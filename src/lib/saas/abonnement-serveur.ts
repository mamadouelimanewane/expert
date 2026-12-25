// Abonnements : ouverture du paiement, confirmation auprès de Versus, activation, contrôle des limites.
import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { consulterPaiement, ErreurVersus, versusConfigure } from "@/lib/paiements/versus";
import { confirmationAbonnement, ILLIMITE, limitesCabinet, nouvelleFin, PLAN_DE_OFFRE, type Offre } from "./abonnement";

/** Le paiement en ligne n'ouvre qu'une fois le cloisonnement des cabinets activé et Versus configuré. */
export function paiementOuvert(): { ouvert: true } | { ouvert: false; raison: string } {
  if (process.env.TENANT_DATA_ISOLATION_READY !== "true") return { ouvert: false, raison: "Le paiement en ligne ouvrira à la fin de la phase de test, une fois le cloisonnement des cabinets activé. Aucun paiement n'est demandé pour l'instant." };
  if (!versusConfigure()) return { ouvert: false, raison: "Le module de paiement n'est pas encore configuré sur la plateforme." };
  return { ouvert: true };
}

const journal = (cabinetId: string, details: string) => prismaSystem.auditLog.create({ data: { cabinetId, action: "SAAS_PAYMENT", entity: "Cabinet", entityId: cabinetId, details } }).catch(() => undefined);

/** Active l'abonnement d'un paiement confirmé ; une confirmation rejouée n'active pas deux fois. */
export async function activerPaiement(paiementId: string, montantRecu: number) {
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { active: false, raison: "paiement introuvable" };
  const transition = await prismaSystem.paiementAbonnement.updateMany({ where: { id: p.id, statut: "EN_ATTENTE" }, data: { statut: "PAYE", confirmeAt: new Date(), message: `Confirmé par Versus (${montantRecu} XOF)` } });
  if (transition.count !== 1) return { active: false, raison: "déjà traité" };
  const c = await prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { abonnementFin: true, plan: true } });
  const mois = p.periodicite === "ANNUEL" ? 12 : 1;
  // Un changement d'offre repart d'aujourd'hui ; un renouvellement de la même offre prolonge la période en cours.
  const memeOffre = c?.plan === PLAN_DE_OFFRE[p.offre as Offre];
  const fin = nouvelleFin(memeOffre ? c?.abonnementFin : null, mois);
  await prismaSystem.cabinet.update({ where: { id: p.cabinetId }, data: { plan: PLAN_DE_OFFRE[p.offre as Offre], statut: "ACTIVE", abonnementFin: fin, periodicite: p.periodicite, maxCollaborateurs: p.utilisateurs, maxDossiers: ILLIMITE, lastPaidAt: new Date(), lastPaidMonths: mois } });
  await journal(p.cabinetId, `Abonnement ${p.offre} activé jusqu'au ${fin.toISOString().slice(0, 10)} (${p.utilisateurs} utilisateur(s), ${p.montant} XOF, ${p.referenceExterne})`);
  return { active: true, fin };
}

/** Redemande le statut à Versus (source de vérité) et active si le paiement est complet. */
export async function verifierPaiement(paiementId: string): Promise<{ statut: string; message: string; fin?: Date }> {
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { statut: "INTROUVABLE", message: "Paiement introuvable." };
  if (p.statut !== "EN_ATTENTE") return { statut: p.statut, message: p.message ?? "" };
  if (!p.referenceVersus) return { statut: "EN_ATTENTE", message: "Référence Versus absente : la confirmation arrivera par notification." };
  let confirmation: unknown;
  try { confirmation = await consulterPaiement(p.referenceVersus); }
  catch (e) { return { statut: "EN_ATTENTE", message: e instanceof ErreurVersus ? e.message : "Versus injoignable pour l'instant." }; }
  const v = confirmationAbonnement(confirmation, { referenceExterne: p.referenceExterne, montant: p.montant });
  if (!v.ok) {
    if (v.definitif) { await prismaSystem.paiementAbonnement.updateMany({ where: { id: p.id, statut: "EN_ATTENTE" }, data: { statut: "ECHEC", message: v.raison } }); await journal(p.cabinetId, `Paiement ${p.referenceExterne} non retenu : ${v.raison}`); return { statut: "ECHEC", message: v.raison }; }
    return { statut: "EN_ATTENTE", message: v.raison };
  }
  const a = await activerPaiement(p.id, v.montant);
  return { statut: "PAYE", message: a.active ? "Abonnement activé." : "Paiement déjà pris en compte.", fin: a.fin };
}

/** Contrôle des limites de l'offre (utilisateurs, dossiers). Actif quand SAAS_LIMITES_ACTIVES=actif ; inactif pendant la phase de test. */
export async function refusLimite(cabinetId: string | null | undefined, type: "utilisateurs" | "dossiers"): Promise<NextResponse | null> {
  if (process.env.SAAS_LIMITES_ACTIVES !== "actif" || !cabinetId) return null;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { plan: true, statut: true, trialExpiresAt: true, ordreVerifie: true, maxCollaborateurs: true, abonnementFin: true } });
  if (!c) return null;
  const l = limitesCabinet(c);
  const actuel = type === "dossiers" ? await prismaSystem.client.count({ where: { cabinetId, isActive: true } }) : await prismaSystem.user.count({ where: { cabinetId, role: { not: "CLIENT" } } });
  const max = type === "dossiers" ? l.dossiers : l.utilisateurs;
  if (actuel < max) return null;
  const texte = type === "dossiers" ? `L'offre ${l.offre === "GRATUIT" ? "Gratuit" : l.offre} comprend ${max} dossiers actifs.` : `Votre abonnement comprend ${max} utilisateur(s).`;
  return NextResponse.json({ error: `${texte} Passez à une offre supérieure ou ajoutez des utilisateurs depuis la page Abonnement.`, limite: type, max }, { status: 402 });
}

/** Tâche quotidienne : abonnement échu depuis plus de 7 jours → retour à l'offre Gratuit (données conservées) ; pendant la grâce, statut « en retard ». */
export async function echeancesAbonnements(maintenant = new Date()) {
  const { etatEcheance } = await import("./abonnement");
  const cabinets = await prismaSystem.cabinet.findMany({ where: { abonnementFin: { not: null }, plan: { in: ["PRO", "PREMIUM"] } }, select: { id: true, plan: true, statut: true, abonnementFin: true } });
  let enRetard = 0, retrogrades = 0;
  for (const c of cabinets) {
    const e = etatEcheance(c, maintenant);
    if (e === "GRACE" && c.statut !== "PAST_DUE") { await prismaSystem.cabinet.update({ where: { id: c.id }, data: { statut: "PAST_DUE" } }); enRetard++; }
    if (e === "ECHU") {
      await prismaSystem.cabinet.update({ where: { id: c.id }, data: { plan: "STARTER", statut: "ACTIVE", abonnementFin: null } });
      await journal(c.id, "Abonnement échu depuis plus de 7 jours : retour à l'offre Gratuit, données conservées.");
      retrogrades++;
    }
  }
  // Demandes de paiement restées en attente plus de 7 jours : annulées.
  const annules = await prismaSystem.paiementAbonnement.updateMany({ where: { statut: "EN_ATTENTE", createdAt: { lt: new Date(maintenant.getTime() - 7 * 86_400_000) } }, data: { statut: "ANNULE", message: "Demande expirée sans paiement." } });
  return { enRetard, retrogrades, demandesExpirees: annules.count };
}
