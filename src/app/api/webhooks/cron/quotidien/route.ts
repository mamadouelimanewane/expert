import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { tracerTache } from "@/lib/plateforme/taches";
import { relancesAutomatiques } from "@/lib/demandes/serveur";
import { relancerConfirmations } from "@/lib/audit/confirmations-serveur";
import { planDonneAccesAgents, restrictionAgentsActive } from "@/lib/agents/acces";
import { genererFacturesRecurrentes } from "@/lib/facturation/recurrente";
import { prismaSystem } from "@/lib/prisma";
import { lancerAgentCloture } from "@/lib/agents/cloture-serveur";
import { rafraichirClotureContinue } from "@/lib/cloture/continue-serveur";
import { executerProceduresDues } from "@/lib/procedures/procedures-serveur";
import { lancerAgentPersonnalise } from "@/lib/agents/serveur-agents";
import { recapitulatifErreurs } from "@/lib/surveillance/erreurs";
import { rappelsAutomatiques } from "@/lib/relances/echeances-serveur";
import { relancesHonorairesAutomatiques } from "@/lib/relances/recouvrement-serveur";
import { synthesesAutomatiques } from "@/lib/compta/synthese-serveur";
import { genererAbonnements } from "@/lib/compta/abonnements-serveur";
import { echeancesAbonnements } from "@/lib/saas/abonnement-serveur";
import { detectionsQuotidiennes, rapportsMensuels } from "@/lib/securite/surveillance-plateforme";
import { alertesBudgetMissions } from "@/lib/missions/alertes-budget";
import { sequenceAccueil } from "@/lib/commercial/sequences-serveur";
import { executerMissionsDues } from "@/lib/agents/equipe-serveur";

// Tâche quotidienne (Vercel Cron) : relances des demandes au client,
// factures des abonnements, expiration des propositions.
// Protégée par CRON_SECRET (Vercel l'envoie dans « Authorization: Bearer … »).
export const maxDuration = 300;

function autorise(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const recu = Buffer.from(req.headers.get("authorization") ?? "");
  const attendu = Buffer.from(`Bearer ${secret}`);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export async function GET(req: Request) {
  if (!autorise(req)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const debutTache = Date.now();
  const maintenant = new Date();
  const resultat: Record<string, unknown> = { at: maintenant.toISOString() };
  try { resultat.relances = await relancesAutomatiques(maintenant); } catch (e) { resultat.relances = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.confirmationsRelancees = await relancerConfirmations(maintenant); } catch (e) { resultat.confirmationsRelancees = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.erreurs = await recapitulatifErreurs(maintenant); } catch (e) { resultat.erreurs = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.rappelsClients = await rappelsAutomatiques(maintenant); } catch (e) { resultat.rappelsClients = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.relancesHonoraires = await relancesHonorairesAutomatiques(maintenant); } catch (e) { resultat.relancesHonoraires = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.synthesesClients = await synthesesAutomatiques(maintenant); } catch (e) { resultat.synthesesClients = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.budgetsMissions = await alertesBudgetMissions(); } catch (e) { resultat.budgetsMissions = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.securite = await detectionsQuotidiennes(maintenant); } catch (e) { resultat.securite = { erreur: e instanceof Error ? e.message : "erreur" }; }
  if (maintenant.getUTCDate() === 1) { try { resultat.rapportsSecurite = await rapportsMensuels(maintenant); } catch (e) { resultat.rapportsSecurite = { erreur: e instanceof Error ? e.message : "erreur" }; } }
  try { resultat.sequenceAccueil = await sequenceAccueil(maintenant); } catch (e) { resultat.sequenceAccueil = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.abonnementsSaas = await echeancesAbonnements(maintenant); } catch (e) { resultat.abonnementsSaas = { erreur: e instanceof Error ? e.message : "erreur" }; }
  // Missions d'agents arrivées à échéance : rapports déposés dans la boîte de réception des destinataires.
  try { resultat.missionsAgents = await executerMissionsDues(maintenant); } catch (e) { resultat.missionsAgents = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.abonnementsComptables = await genererAbonnements(maintenant); } catch (e) { resultat.abonnementsComptables = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.facturation = await genererFacturesRecurrentes(maintenant); } catch (e) { resultat.facturation = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try {
    const envoyees = await prismaSystem.proposal.findMany({ where: { status: "SENT", envoyeeAt: { not: null } }, select: { id: true, envoyeeAt: true, validiteJours: true }, take: 5000 });
    const expirees = envoyees.filter((p) => p.envoyeeAt!.getTime() + (p.validiteJours ?? 30) * 86_400_000 < maintenant.getTime()).map((p) => p.id);
    if (expirees.length) await prismaSystem.proposal.updateMany({ where: { id: { in: expirees }, status: "SENT" }, data: { status: "EXPIRED" } });
    resultat.propositionsExpirees = expirees.length;
  } catch (e) { resultat.propositionsExpirees = { erreur: e instanceof Error ? e.message : "erreur" }; }
  // Clôture en continu : chaque jour, le mois en cours des dossiers qui ont reçu des écritures depuis 26 h (sans IA).
  try {
    resultat.clotureContinue = await rafraichirClotureContinue({ depuis: new Date(maintenant.getTime() - 26 * 3_600_000), tempsMaxMs: 60_000 });
  } catch (e) { resultat.clotureContinue = { erreur: e instanceof Error ? e.message : "erreur" }; }
  // Procédures décrites par les cabinets, arrivées à échéance (préparent le travail, n'envoient rien).
  try { resultat.procedures = await executerProceduresDues(maintenant); } catch (e) { resultat.procedures = { erreur: e instanceof Error ? e.message : "erreur" }; }
  // Le 5 du mois : l'agent de clôture passe sur tous les dossiers pour le mois écoulé,
  // puis les agents personnalisés mensuels (hors portée « dossier », qui demande un choix).
  if (maintenant.getUTCDate() === 5) {
    const m = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 1, 1));
    const periode = `${m.getUTCFullYear()}-${String(m.getUTCMonth() + 1).padStart(2, "0")}`;
    const debut = Date.now();
    let clotures = 0, agents = 0;
    // Niveau Complet seulement, quand la restriction est active.
    const plans = new Map<string, string>();
    const autorise = async (cabinetId: string) => {
      if (!restrictionAgentsActive()) return true;
      if (!plans.has(cabinetId)) plans.set(cabinetId, (await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { plan: true } }))?.plan ?? "");
      return planDonneAccesAgents(plans.get(cabinetId));
    };
    try {
      const paires = await prismaSystem.tpeJournal.findMany({ where: { cabinetId: { not: null } }, select: { cabinetId: true, clientId: true }, distinct: ["cabinetId", "clientId"], take: 2000 });
      for (const p of paires) {
        if (Date.now() - debut > 150_000) break;
        if (p.cabinetId && await autorise(p.cabinetId) && await lancerAgentCloture({ cabinetId: p.cabinetId, clientId: p.clientId, periode }).catch(() => null)) clotures++;
      }
      const mensuels = await prismaSystem.agentPersonnalise.findMany({ where: { actif: true, frequence: "MENSUELLE", portee: { not: "DOSSIER" } }, select: { id: true, cabinetId: true }, take: 20 });
      for (const a of mensuels) {
        if (Date.now() - debut > 260_000) break;
        if (a.cabinetId && await autorise(a.cabinetId) && await lancerAgentPersonnalise({ cabinetId: a.cabinetId, agentId: a.id }).catch(() => null)) agents++;
      }
    } catch (e) { resultat.mensuelErreur = e instanceof Error ? e.message : "erreur"; }
    resultat.mensuel = { periode, clotures, agents };
  }
  console.log("Tâche quotidienne :", JSON.stringify(resultat));
  await tracerTache("QUOTIDIENNE", debutTache, resultat);
  return NextResponse.json(resultat);
}
