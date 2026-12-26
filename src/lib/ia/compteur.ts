import { headers } from "next/headers";
import { prismaSystem } from "@/lib/prisma";
import {
  creditsInclus, creditsPourAppel, coutUsd, debutDuMois, estNiveau, quotasActifs, soldeCredits,
  type NiveauIA,
} from "./tarification";

/**
 * Compteur de consommation IA d'un cabinet.
 *
 * Chaque appel à un modèle est enregistré (jetons, coût réel, crédits débités).
 * Les crédits inclus du mois partent en premier, puis ceux des packs achetés.
 * Les quotas ne bloquent que si IA_QUOTAS=actif ; sinon on mesure seulement.
 */

export class IADesactivee extends Error {
  constructor() {
    super("L'intelligence artificielle est désactivée pour ce cabinet. L'administrateur peut la réactiver dans Paramètres › IA : niveau et crédits.");
    this.name = "IADesactivee";
  }
}

export class CreditsIAEpuises extends Error {
  constructor() {
    super("Crédits IA épuisés pour ce mois. Achetez un pack dans Paramètres › Intelligence artificielle, ou passez au niveau Économique.");
    this.name = "CreditsIAEpuises";
  }
}

export type ContexteIA = { cabinetId: string | null; userId: string | null };

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** Cabinet et utilisateur de la requête en cours, quand il y en a une. */
export async function contexteIA(): Promise<ContexteIA> {
  try {
    const h = await headers();
    const cabinetId = h.get("x-c360-cabinet-id");
    const userId = h.get("x-c360-user-id");
    return {
      cabinetId: cabinetId && OBJECT_ID.test(cabinetId) ? cabinetId : null,
      userId: userId && OBJECT_ID.test(userId) ? userId : null,
    };
  } catch {
    // Hors requête (tâche planifiée, after()) : pas de contexte.
    return { cabinetId: null, userId: null };
  }
}

export async function niveauDuCabinet(cabinetId: string | null): Promise<NiveauIA> {
  if (!cabinetId) return "equilibre";
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { niveauIA: true } });
  return estNiveau(c?.niveauIA) ? c!.niveauIA as NiveauIA : "equilibre";
}

/** Le cabinet accepte-t-il l'IA de secours (DeepSeek, hébergée hors du cadre du cabinet) ? */
export async function secoursAutorise(cabinetId: string | null): Promise<boolean> {
  if (!cabinetId) return true;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { iaSecoursAutorise: true } });
  return c?.iaSecoursAutorise !== false;
}

export const MESSAGE_SECOURS_REFUSE = "Le moteur IA principal est indisponible et votre cabinet a désactivé l'IA de secours : réessayez plus tard.";

export type EtatCredits = {
  formule: string;
  collaborateurs: number;
  inclus: number;
  consommesInclus: number;
  bonus: number;
  solde: number;
  quotasActifs: boolean;
  niveau: NiveauIA;
  secoursAutorise: boolean;
  iaDesactivee: boolean;
};

export async function etatCredits(cabinetId: string): Promise<EtatCredits> {
  const [cabinet, collaborateurs, conso] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { plan: true, creditsIABonus: true, niveauIA: true, iaSecoursAutorise: true, iaDesactivee: true } }),
    prismaSystem.user.count({ where: { cabinetId, role: { not: "CLIENT" } } }),
    prismaSystem.usageIA.aggregate({
      where: { cabinetId, createdAt: { gte: debutDuMois() } },
      _sum: { credits: true, creditsBonus: true },
    }),
  ]);
  const formule = cabinet?.plan ?? "STARTER";
  const inclus = creditsInclus(formule, collaborateurs);
  const consommesInclus = (conso._sum.credits ?? 0) - (conso._sum.creditsBonus ?? 0);
  const bonus = cabinet?.creditsIABonus ?? 0;
  return {
    formule, collaborateurs, inclus, consommesInclus, bonus,
    solde: soldeCredits(inclus, bonus, consommesInclus),
    quotasActifs: quotasActifs(),
    niveau: estNiveau(cabinet?.niveauIA) ? cabinet!.niveauIA as NiveauIA : "equilibre",
    secoursAutorise: cabinet?.iaSecoursAutorise !== false,
    iaDesactivee: cabinet?.iaDesactivee === true,
  };
}

/** Refuse l'appel quand les quotas sont actifs et le solde à zéro. */
export async function verifierCredits(cabinetId: string | null) {
  if (!cabinetId) return;
  // Choix de l'administrateur : aucune donnée du cabinet n'est envoyée à un moteur d'IA.
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { iaDesactivee: true } });
  if (c?.iaDesactivee) throw new IADesactivee();
  if (!quotasActifs()) return;
  const etat = await etatCredits(cabinetId);
  if (etat.solde <= 0) throw new CreditsIAEpuises();
}

export type Consommation = {
  fonction: string;
  fournisseur: "anthropic" | "deepseek";
  modele: string;
  niveau: NiveauIA;
  jetonsEntree: number;
  jetonsSortie: number;
};

/** Enregistre un appel et débite les crédits. N'interrompt jamais la réponse en cas d'échec. */
export async function enregistrerConsommation(c: Consommation, ctx?: ContexteIA) {
  try {
    const { cabinetId, userId } = ctx ?? (await contexteIA());
    const credits = creditsPourAppel(c.modele, c.jetonsEntree, c.jetonsSortie);
    let creditsBonus = 0;
    if (cabinetId && credits > 0) {
      const etat = await etatCredits(cabinetId);
      const resteInclus = Math.max(0, etat.inclus - etat.consommesInclus);
      creditsBonus = Math.min(etat.bonus, Math.max(0, credits - resteInclus));
      if (creditsBonus > 0) {
        await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { creditsIABonus: { decrement: creditsBonus } } });
      }
    }
    await prismaSystem.usageIA.create({
      data: {
        cabinetId, userId, fonction: c.fonction.slice(0, 80), fournisseur: c.fournisseur, modele: c.modele, niveau: c.niveau,
        jetonsEntree: c.jetonsEntree, jetonsSortie: c.jetonsSortie,
        coutUsd: coutUsd(c.modele, c.jetonsEntree, c.jetonsSortie), credits, creditsBonus,
      },
    });
  } catch (e) {
    console.error("Compteur IA : enregistrement impossible —", e instanceof Error ? e.message.slice(0, 200) : e);
  }
}

/** Opérateurs de la plateforme (pas les admins de cabinet) : seuls à confirmer un paiement de pack. */
/**
 * Opérateur de la plateforme : adresse listée dans PLATEFORME_ADMINS ET session ouverte par un vrai mot de passe.
 * La connexion de la phase de test (n'importe quelle adresse, n'importe quel mot de passe) ne donne jamais ce droit.
 */
export function estOperateurSession(session: { email?: string | null; authReelle?: boolean } | null | undefined) {
  return !!session?.authReelle && estOperateur(session.email);
}

/** Opérateurs du support (PLATEFORME_SUPPORT) : lecture du back-office et traitement des tickets, sans action sur les abonnements ni les données. */
export function estSupport(email: string | null | undefined) {
  const liste = (process.env.PLATEFORME_SUPPORT ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && liste.includes(email.toLowerCase());
}

/** Niveau d'un compte sur la plateforme (session réelle exigée). */
export function niveauOperateurSession(session: { email?: string | null; authReelle?: boolean } | null | undefined): "admin" | "support" | null {
  if (!session?.authReelle) return null;
  if (estOperateur(session.email)) return "admin";
  if (estSupport(session.email)) return "support";
  return null;
}

/** Adresse listée parmi les opérateurs (à combiner avec une session réelle : voir estOperateurSession). */
export function estOperateur(email: string | null | undefined) {
  const liste = (process.env.PLATEFORME_ADMINS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && liste.includes(email.toLowerCase());
}

