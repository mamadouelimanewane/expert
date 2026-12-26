// Abonnements : ouverture du paiement, confirmation auprès de Versus, activation, contrôle des limites.
import { parrainageAcquis } from "@/lib/commercial/pilotage-serveur";
import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { consulterPaiement, ErreurVersus, versusConfigure } from "@/lib/paiements/versus";
import { accesPro, confirmationAbonnement, ILLIMITE, limitesCabinet, moduleProDe, nouvelleFin, PLAN_DE_OFFRE, type Offre } from "./abonnement";
import { AuthService } from "@/lib/auth";
import { notifierAbonnement } from "./notifications";

/** Numéro de reçu continu par année sur la plateforme (R-2027-0001). */
export async function prochainNumeroRecu(maintenant = new Date()) {
  const annee = maintenant.getUTCFullYear();
  for (let essai = 0; essai < 3; essai++) {
    try {
      const c = await prismaSystem.compteurRecu.upsert({ where: { annee }, create: { annee, dernier: 1 }, update: { dernier: { increment: 1 } } });
      return `R-${annee}-${String(c.dernier).padStart(4, "0")}`;
    } catch { /* création concurrente du compteur : on recommence */ }
  }
  throw new Error("Numérotation des reçus indisponible.");
}

/** Le paiement en ligne n'ouvre qu'une fois le cloisonnement des cabinets activé et Versus configuré. */
export function paiementOuvert(): { ouvert: true } | { ouvert: false; raison: string } {
  if (process.env.TENANT_DATA_ISOLATION_READY !== "true") return { ouvert: false, raison: "Le paiement en ligne ouvrira à la fin de la phase de test, une fois le cloisonnement des cabinets activé. Aucun paiement n'est demandé pour l'instant." };
  if (!versusConfigure()) return { ouvert: false, raison: "Le module de paiement n'est pas encore configuré sur la plateforme." };
  return { ouvert: true };
}

const journal = (cabinetId: string, details: string) => prismaSystem.auditLog.create({ data: { cabinetId, action: "SAAS_PAYMENT", entity: "Cabinet", entityId: cabinetId, details } }).catch(() => undefined);

/** Active l'abonnement d'un paiement confirmé ; une confirmation rejouée n'active pas deux fois. */
export async function activerPaiement(paiementId: string, montantRecu: number, source = "Versus") {
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { active: false, raison: "paiement introuvable" };
  const transition = await prismaSystem.paiementAbonnement.updateMany({ where: { id: p.id, statut: "EN_ATTENTE" }, data: { statut: "PAYE", confirmeAt: new Date(), message: `Confirmé ${source === "Versus" ? "par Versus" : source} (${montantRecu} XOF)` } });
  if (transition.count !== 1) return { active: false, raison: "déjà traité" };
  const c = await prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { abonnementFin: true, plan: true } });
  const mois = p.periodicite === "ANNUEL" ? 12 : 1;
  // Un changement d'offre repart d'aujourd'hui ; un renouvellement de la même offre prolonge la période en cours.
  const memeOffre = c?.plan === PLAN_DE_OFFRE[p.offre as Offre];
  const fin = nouvelleFin(memeOffre ? c?.abonnementFin : null, mois);
  const debut = new Date(fin); debut.setUTCMonth(debut.getUTCMonth() - mois);
  const numeroRecu = await prochainNumeroRecu();
  await prismaSystem.paiementAbonnement.update({ where: { id: p.id }, data: { numeroRecu, periodeDebut: debut, periodeFin: fin } });
  await prismaSystem.cabinet.update({ where: { id: p.cabinetId }, data: { plan: PLAN_DE_OFFRE[p.offre as Offre], statut: "ACTIVE", abonnementFin: fin, periodicite: p.periodicite, maxCollaborateurs: p.utilisateurs, maxDossiers: ILLIMITE, lastPaidAt: new Date(), lastPaidMonths: mois } });
  await journal(p.cabinetId, `Abonnement ${p.offre} activé jusqu'au ${fin.toISOString().slice(0, 10)} (${p.utilisateurs} utilisateur(s), ${p.montant} XOF, ${p.referenceExterne}, reçu ${numeroRecu})`);
  await notifierAbonnement(p.cabinetId, { type: "PAYE", offre: p.offre, montant: p.montant, fin, numeroRecu, paiementId: p.id });
  await parrainageAcquis(p.cabinetId);
  return { active: true, fin };
}

/** Redemande le statut à Versus (source de vérité) et active si le paiement est complet. */
export async function verifierPaiement(paiementId: string, opts: { referenceProposee?: string } = {}): Promise<{ statut: string; message: string; fin?: Date }> {
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { statut: "INTROUVABLE", message: "Paiement introuvable." };
  if (p.statut !== "EN_ATTENTE") return { statut: p.statut, message: p.message ?? "" };
  // Une référence reçue par notification n'est retenue que si Versus confirme qu'elle porte notre référence.
  const proposee = !p.referenceVersus && opts.referenceProposee ? opts.referenceProposee : null;
  const refVersus = p.referenceVersus ?? proposee;
  if (!refVersus) return { statut: "EN_ATTENTE", message: "Référence Versus absente : la confirmation arrivera par notification." };
  let confirmation: unknown;
  try { confirmation = await consulterPaiement(refVersus); }
  catch (e) { return { statut: "EN_ATTENTE", message: e instanceof ErreurVersus ? e.message : "Versus injoignable pour l'instant." }; }
  const v = confirmationAbonnement(confirmation, { referenceExterne: p.referenceExterne, montant: p.montant, exigerReference: !!proposee });
  if (v.ok && proposee) await prismaSystem.paiementAbonnement.update({ where: { id: p.id }, data: { referenceVersus: proposee } });
  if (!v.ok) {
    if (v.definitif) { await prismaSystem.paiementAbonnement.updateMany({ where: { id: p.id, statut: "EN_ATTENTE" }, data: { statut: "ECHEC", message: v.raison } }); await journal(p.cabinetId, `Paiement ${p.referenceExterne} non retenu : ${v.raison}`); await notifierAbonnement(p.cabinetId, { type: "ECHEC", offre: p.offre, montant: p.montant, raison: v.raison }); return { statut: "ECHEC", message: v.raison }; }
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
  const actuel = type === "dossiers" ? await prismaSystem.client.count({ where: { cabinetId, isActive: true } }) : await prismaSystem.user.count({ where: { cabinetId, role: { not: "CLIENT" }, isActive: true } });
  const max = type === "dossiers" ? l.dossiers : l.utilisateurs;
  if (actuel < max) return null;
  const texte = type === "dossiers" ? `L'offre ${l.offre === "GRATUIT" ? "Gratuit" : l.offre} comprend ${max} dossiers actifs.` : `Votre abonnement comprend ${max} utilisateur(s).`;
  return NextResponse.json({ error: `${texte} Passez à une offre supérieure ou ajoutez des utilisateurs depuis la page Abonnement.`, limite: type, max }, { status: 402 });
}

/** Tâche quotidienne : abonnement échu depuis plus de 7 jours → retour à l'offre Gratuit (données conservées) ; pendant la grâce, statut « en retard ». */
export async function echeancesAbonnements(maintenant = new Date()) {
  const { etatEcheance } = await import("./abonnement");
  const cabinets = await prismaSystem.cabinet.findMany({ where: { abonnementFin: { not: null }, plan: { in: ["PRO", "PREMIUM"] } }, select: { id: true, plan: true, statut: true, abonnementFin: true, rappelEcheanceAt: true } });
  let enRetard = 0, retrogrades = 0, rappels = 0;
  for (const c of cabinets) {
    const e = etatEcheance(c, maintenant);
    // Rappel à 7 jours puis le jour de l'échéance, une fois chacun.
    const jours = Math.ceil((c.abonnementFin!.getTime() - maintenant.getTime()) / 86_400_000);
    const dejaRappele = c.rappelEcheanceAt && maintenant.getTime() - c.rappelEcheanceAt.getTime() < 5 * 86_400_000;
    if ((jours === 7 || jours === 0) && !dejaRappele) { await notifierAbonnement(c.id, { type: "ECHEANCE", offre: c.plan, fin: c.abonnementFin!, jours }); await prismaSystem.cabinet.update({ where: { id: c.id }, data: { rappelEcheanceAt: maintenant } }); rappels++; }
    if (e === "GRACE" && c.statut !== "PAST_DUE") { await prismaSystem.cabinet.update({ where: { id: c.id }, data: { statut: "PAST_DUE" } }); enRetard++; }
    if (e === "ECHU") {
      await prismaSystem.cabinet.update({ where: { id: c.id }, data: { plan: "STARTER", statut: "ACTIVE", abonnementFin: null } });
      await journal(c.id, "Abonnement échu depuis plus de 7 jours : retour à l'offre Gratuit, données conservées.");
      await notifierAbonnement(c.id, { type: "RETROGRADE", offre: c.plan });
      retrogrades++;
    }
  }
  // Essais : rappel à 3 jours et le dernier jour, puis passage en offre Gratuit (données conservées).
  let essaisTermines = 0, rappelsEssai = 0;
  const essais = await prismaSystem.cabinet.findMany({ where: { statut: "TRIAL" }, select: { id: true, plan: true, trialExpiresAt: true, abonnementFin: true, rappelEcheanceAt: true } });
  for (const c of essais) {
    if (!c.trialExpiresAt) continue;
    const jours = Math.ceil((c.trialExpiresAt.getTime() - maintenant.getTime()) / 86_400_000);
    const dejaRappele = c.rappelEcheanceAt && maintenant.getTime() - c.rappelEcheanceAt.getTime() < 2 * 86_400_000;
    if ((jours === 3 || jours === 1) && !dejaRappele) { await notifierAbonnement(c.id, { type: "ESSAI_PROCHE", fin: c.trialExpiresAt, jours }); await prismaSystem.cabinet.update({ where: { id: c.id }, data: { rappelEcheanceAt: maintenant } }); rappelsEssai++; }
    if (c.trialExpiresAt.getTime() <= maintenant.getTime()) {
      // Un abonnement payé en cours reste acquis ; sinon le cabinet passe en Gratuit.
      await prismaSystem.cabinet.update({ where: { id: c.id }, data: c.abonnementFin && c.abonnementFin.getTime() > maintenant.getTime() ? { statut: "ACTIVE" } : { statut: "ACTIVE", plan: "STARTER", abonnementFin: null } });
      await journal(c.id, "Essai terminé : passage en offre Gratuit, données conservées.");
      await notifierAbonnement(c.id, { type: "ESSAI_TERMINE" });
      essaisTermines++;
    }
  }
  // Demandes de paiement restées en attente plus de 7 jours : annulées.
  const annules = await prismaSystem.paiementAbonnement.updateMany({ where: { statut: "EN_ATTENTE", createdAt: { lt: new Date(maintenant.getTime() - 7 * 86_400_000) } }, data: { statut: "ANNULE", message: "Demande expirée sans paiement." } });
  return { enRetard, retrogrades, rappels, essaisTermines, rappelsEssai, demandesExpirees: annules.count };
}


/** Verrou des modules Pro pour un cabinet en offre Gratuit (actif avec SAAS_LIMITES_ACTIVES=actif). Les opérateurs passent. */
export async function verrouModulePro(req: Request): Promise<NextResponse | null> {
  if (process.env.SAAS_LIMITES_ACTIVES !== "actif") return null;
  if (!moduleProDe(new URL(req.url).pathname)) return null;
  const session = await AuthService.getSession().catch(() => null);
  if (!session?.cabinetId) return null;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { plan: true, statut: true, trialExpiresAt: true, ordreVerifie: true, maxCollaborateurs: true, abonnementFin: true } });
  if (!c || accesPro(c)) return null;
  return NextResponse.json({ error: "Cette fonction fait partie de l'offre Pro. Passez à Pro depuis la page Abonnement pour l'utiliser.", offreRequise: "PRO" }, { status: 402 });
}


export type PaiementHorsLigne = { cabinetId: string; offre: "PRO" | "GOLD"; periodicite: "MENSUEL" | "ANNUEL"; utilisateurs: number; montant: number; mode: "VIREMENT" | "ESPECES" | "CHEQUE" | "MOBILE_MONEY"; reference?: string; operateurId: string };

/** Règlement reçu hors ligne (virement, espèces, chèque, Mobile Money) : paiement enregistré, reçu numéroté, offre activée. */
export async function enregistrerPaiementHorsLigne(p: PaiementHorsLigne) {
  const c = await prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { id: true } });
  if (!c) return { erreur: "Cabinet introuvable." };
  const ref = `horsligne-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const paiement = await prismaSystem.paiementAbonnement.create({ data: { cabinetId: p.cabinetId, offre: p.offre, periodicite: p.periodicite, utilisateurs: p.utilisateurs, montant: Math.round(p.montant), referenceExterne: ref, referenceVersus: p.reference?.slice(0, 100) || null, modeReglement: p.mode, demandeParId: p.operateurId } });
  const a = await activerPaiement(paiement.id, Math.round(p.montant), `hors ligne (${p.mode.toLowerCase().replace("_", " ")}${p.reference ? `, réf. ${p.reference}` : ""}) par un opérateur`);
  return { paiementId: paiement.id, fin: a.fin };
}

/** Annulation ou remboursement d'un paiement confirmé : la période payée est retirée, le reçu reste numéroté et marqué annulé. */
export async function annulerPaiementAbonnement(paiementId: string, motif: string, operateurId: string, maintenant = new Date()) {
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { erreur: "Paiement introuvable." };
  if (p.statut !== "PAYE") return { erreur: "Seul un paiement confirmé peut être annulé." };
  const t = await prismaSystem.paiementAbonnement.updateMany({ where: { id: p.id, statut: "PAYE" }, data: { statut: "ANNULE", annuleAt: maintenant, annuleMotif: motif.slice(0, 300), annuleParId: operateurId } });
  if (t.count !== 1) return { erreur: "Paiement déjà traité." };
  const c = await prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { abonnementFin: true } });
  if (c?.abonnementFin) {
    const fin = new Date(c.abonnementFin);
    fin.setUTCMonth(fin.getUTCMonth() - (p.periodicite === "ANNUEL" ? 12 : 1));
    await prismaSystem.cabinet.update({ where: { id: p.cabinetId }, data: fin.getTime() > maintenant.getTime() ? { abonnementFin: fin } : { abonnementFin: null, plan: "STARTER", statut: "ACTIVE" } });
  }
  await journal(p.cabinetId, `Paiement ${p.numeroRecu ?? p.referenceExterne} annulé par un opérateur (${p.montant} XOF) : ${motif}`);
  return { ok: true };
}
