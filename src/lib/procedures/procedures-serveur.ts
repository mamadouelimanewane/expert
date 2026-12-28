import { prismaSystem } from "@/lib/prisma";
import { urlPortailClient } from "@/lib/portail/lien";
import { MARQUE_PIECE_A_RECLAMER, lienWhatsApp, messageRelance, normaliserTelephoneSN, regrouperParClient, type LigneEnAttente } from "@/lib/relances/pieces-manquantes";
import { tableauRecouvrement, preparerRelance } from "@/lib/relances/recouvrement-serveur";
import { construireRappels } from "@/lib/relances/echeances-serveur";
import { rafraichirClotureContinue, etatsClotureContinue } from "@/lib/cloture/continue-serveur";
import { synthese } from "@/lib/cloture/continue";
import { signauxPortefeuille } from "@/lib/portefeuille/signaux-serveur";
import { ACTIONS, prochainLancement, type ActionJournal, type CodeAction, type JournalProcedure } from "./procedures";

type Procedure = { id: string; cabinetId: string | null; nom: string; action: string; frequence: string; jour: number; destinataires: string[]; creeParId: string | null };

const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Client";

async function relancePieces(cabinetId: string): Promise<ActionJournal[]> {
  const lignes = (await prismaSystem.tpeJournal.findMany({
    where: { cabinetId, status: "PENDING", imputationNote: { contains: MARQUE_PIECE_A_RECLAMER } },
    select: { id: true, clientId: true, date: true, libelle: true, montant: true, imputationNote: true }, take: 5000,
  })) as LigneEnAttente[];
  const groupes = regrouperParClient(lignes);
  if (!groupes.size) return [];
  const [clients, cab] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, id: { in: [...groupes.keys()] } }, select: { id: true, companyName: true, firstName: true, lastName: true, phone: true, portalEnabled: true, portalToken: true } }),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
  ]);
  const nomCabinet = cab?.raisonSociale || cab?.nom || "Votre cabinet comptable";
  return clients.map((c) => {
    const pieces = groupes.get(c.id) ?? [];
    const tel = normaliserTelephoneSN(c.phone);
    const message = messageRelance({ nomClient: nom(c), nomCabinet, pieces, lienDepot: c.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null });
    return { clientId: c.id, client: nom(c), description: `${pieces.length} pièce(s) à réclamer — message prêt${tel ? "" : " (téléphone manquant)"}`, lien: tel ? lienWhatsApp(tel, message) : "/comptabilite/pieces-a-reclamer" };
  });
}

async function relanceHonoraires(cabinetId: string, maintenant: Date): Promise<ActionJournal[]> {
  const t = await tableauRecouvrement(cabinetId, maintenant);
  const res: ActionJournal[] = [];
  for (const c of t.parClient) {
    if (!c.factures.some((f) => f.echue && f.aFaire)) continue;
    const r = await preparerRelance(cabinetId, c.clientId, null, maintenant);
    if (r) res.push({ clientId: c.clientId, client: c.nom, description: `Relance niveau ${r.niveau} — ${r.factures.length} facture(s) échue(s)`, lien: r.lienWhatsApp ?? "/billing/recouvrement" });
  }
  return res;
}

async function rappelsEcheances(cabinetId: string, maintenant: Date): Promise<ActionJournal[]> {
  const r = await construireRappels(cabinetId, maintenant);
  return r.map((d) => ({ clientId: d.clientId, client: d.nom, description: `${d.objets.length} échéance(s) à rappeler`, lien: d.lienWhatsApp ?? "/clients/rappels" }));
}

/** Exécute une procédure : prépare le travail, journalise, notifie, programme le passage suivant. */
export async function executerProcedure(p: Procedure, maintenant = new Date(), lanceParId?: string | null): Promise<JournalProcedure | null> {
  if (!p.cabinetId) return null;
  const cabinetId = p.cabinetId;
  const action = p.action as CodeAction;
  let actions: ActionJournal[] = [];
  let resume = "";
  let erreur: string | null = null;
  try {
    if (action === "RELANCE_PIECES") { actions = await relancePieces(cabinetId); resume = `${actions.length} relance(s) de pièces prête(s) à envoyer.`; }
    else if (action === "RELANCE_HONORAIRES") { actions = await relanceHonoraires(cabinetId, maintenant); resume = `${actions.length} relance(s) d'honoraires prête(s) à envoyer.`; }
    else if (action === "RAPPEL_ECHEANCES") { actions = await rappelsEcheances(cabinetId, maintenant); resume = `${actions.length} rappel(s) d'échéances prêt(s).`; }
    else if (action === "CLOTURE_CONTINUE") {
      const r = await rafraichirClotureContinue({ cabinetId, tempsMaxMs: 120_000 });
      const etats = await etatsClotureContinue(cabinetId, r.periode);
      const s = synthese(etats);
      actions = etats.filter((e) => e.etat === "BLOQUE" || e.propositions > 0).slice(0, 50).map((e) => ({ clientId: e.clientId, client: e.client, description: `${e.avancement} % — ${e.aFaire} contrôle(s), ${e.propositions} écriture(s) proposée(s)`, lien: `/comptabilite/agent-cloture?clientId=${e.clientId}&periode=${e.periode}` }));
      resume = `${r.traites} dossier(s) recalculé(s) : ${s.prets} prêt(s), ${s.bloques} bloqué(s), avancement moyen ${s.avancementMoyen} %.`;
    }
    else if (action === "SIGNAUX_PORTEFEUILLE") {
      const sig = await signauxPortefeuille(cabinetId, maintenant);
      actions = sig.slice(0, 50).map((s) => ({ clientId: s.clientId, client: s.client, description: `${s.titre} : ${s.detail}`, lien: s.lien }));
      resume = `${sig.filter((s) => s.nature === "RISQUE").length} point(s) d'attention, ${sig.filter((s) => s.nature === "OCCASION").length} occasion(s).`;
    }
    else erreur = "Action inconnue.";
  } catch (e) {
    erreur = e instanceof Error ? e.message : "Erreur";
  }

  const journal: JournalProcedure = { procedureId: p.id, nom: p.nom, action, actions, resume: erreur ? `Échec : ${erreur}` : resume, at: maintenant.toISOString() };
  const run = await prismaSystem.agentRun.create({ data: { cabinetId, type: "PROCEDURE", periode: maintenant.toISOString().slice(0, 7), resultat: journal as object, statut: erreur ? "ERREUR" : "TERMINE", lanceParId: lanceParId ?? null } });
  await prismaSystem.procedureCabinet.update({ where: { id: p.id }, data: { dernierLancementAt: maintenant, dernierRunId: run.id, derniereErreur: erreur, prochainLancementAt: prochainLancement(p.frequence, p.jour, maintenant) } });
  const auteur = lanceParId ?? p.creeParId;
  if (auteur) await prismaSystem.auditLog.create({ data: { cabinetId, userId: auteur, action: "CREATE", entity: "PROCEDURE", entityId: p.id, details: `Routine « ${p.nom} »${lanceParId ? "" : " (automatique)"} : ${journal.resume}` } }).catch(() => undefined);

  const destinataires = p.destinataires.length ? p.destinataires : p.creeParId ? [p.creeParId] : [];
  if (destinataires.length && (actions.length || erreur)) {
    const valides = await prismaSystem.user.findMany({ where: { id: { in: destinataires }, cabinetId, isActive: true }, select: { id: true } });
    if (valides.length) await prismaSystem.notification.createMany({ data: valides.map((u) => ({ cabinetId, userId: u.id, type: erreur ? "WARNING" : "INFO", title: `Routine « ${p.nom} »`.slice(0, 160), message: journal.resume.slice(0, 1000), lien: "/agents/procedures" })) }).catch(() => undefined);
  }
  return journal;
}

/** Tâche quotidienne : procédures arrivées à échéance. */
export async function executerProceduresDues(maintenant = new Date(), tempsMaxMs = 90_000) {
  const debut = Date.now();
  const dues = await prismaSystem.procedureCabinet.findMany({ where: { actif: true, prochainLancementAt: { lte: maintenant } }, take: 100 });
  let faites = 0;
  for (const p of dues) {
    if (Date.now() - debut > tempsMaxMs) break;
    if (await executerProcedure(p, maintenant).catch(() => null)) faites++;
  }
  return { dues: dues.length, faites };
}

export const LIENS_ACTIONS = Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v.lien]));
