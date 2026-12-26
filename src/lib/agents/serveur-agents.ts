import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { pieceAReclamer } from "@/lib/relances/pieces-manquantes";
import { completer } from "@/lib/llm";
import { contexteCabinet, contexteDossier } from "@/lib/ia/contexte-dossier";
import { scorerEcritures, carteChaleur } from "@/lib/audit/score-ecritures";
import { ratiosDepuisFlux } from "@/lib/benchmark/portefeuille";
import { santeDossier, type Indicateurs } from "./portefeuille";
import { echantillon, pointer, type Piece } from "./pointage";
import { blocConnaissances, connaissancesPertinentes } from "./regles-agents";
import { connaissancesDuCabinet } from "./equipe-serveur";

const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) =>
  c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const JOUR = 86_400_000;

// ── Santé du portefeuille ────────────────────────────────────────────────────
export async function santePortefeuille(cabinetId: string) {
  const maintenant = new Date();
  const [clients, lignes, demandes, declarations, factures, clotures] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, sector: true }, take: 2000 }),
    prismaSystem.tpeJournal.findMany({ where: { cabinetId, status: { not: "REJECTED" } }, select: { clientId: true, date: true, status: true, debitCompte: true, creditCompte: true, imputationNote: true }, take: 300_000 }),
    prismaSystem.clientRequest.findMany({ where: { cabinetId, statut: { in: ["ENVOYEE", "A_REVOIR"] }, echeance: { lt: maintenant } }, select: { clientId: true } }),
    prismaSystem.taxDeclaration.findMany({ where: { cabinetId, status: { in: ["DRAFT", "PENDING"] }, dueDate: { lte: new Date(maintenant.getTime() + 7 * JOUR) } }, select: { clientId: true, dueDate: true } }),
    prismaSystem.invoice.findMany({ where: { cabinetId, status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: maintenant } }, select: { clientId: true } }),
    prismaSystem.agentRun.findMany({ where: { cabinetId, type: "CLOTURE_MENSUELLE" }, orderBy: { createdAt: "desc" }, select: { clientId: true, periode: true, resultat: true }, take: 3000 }),
  ]);
  const vide = (): Indicateurs => ({ ecrituresEnAttente: 0, lignesAttente471: 0, piecesAReclamer: 0, demandesEnRetard: 0, declarationsEnRetard: 0, declarationsSous7Jours: 0, joursDepuisDerniereEcriture: null, honorairesImpayes: 0, avancementCloture: null });
  const parClient = new Map<string, Indicateurs & { derniere: string | null }>(clients.map((c) => [c.id, { ...vide(), derniere: null }]));
  for (const l of lignes) {
    const i = parClient.get(l.clientId);
    if (!i) continue;
    if (l.status === "PENDING") i.ecrituresEnAttente++;
    if (/^47[01]/.test(l.debitCompte) || /^47[01]/.test(l.creditCompte)) i.lignesAttente471++;
    if (pieceAReclamer(l.imputationNote)) i.piecesAReclamer++;
    const d = normaliserDateISO(l.date);
    if (d && (!i.derniere || d > i.derniere)) i.derniere = d;
  }
  for (const d of demandes) { const i = parClient.get(d.clientId); if (i) i.demandesEnRetard++; }
  for (const d of declarations) { const i = parClient.get(d.clientId); if (i) { if (d.dueDate < maintenant) i.declarationsEnRetard++; else i.declarationsSous7Jours++; } }
  for (const f of factures) { const i = parClient.get(f.clientId); if (i) i.honorairesImpayes++; }
  const vus = new Set<string>();
  for (const c of clotures) {
    if (!c.clientId || vus.has(c.clientId)) continue;
    vus.add(c.clientId);
    const i = parClient.get(c.clientId);
    const av = (c.resultat as { avancement?: number } | null)?.avancement;
    if (i && typeof av === "number") i.avancementCloture = av;
  }
  const dossiers = clients.map((c) => {
    const i = parClient.get(c.id)!;
    i.joursDepuisDerniereEcriture = i.derniere ? Math.round((maintenant.getTime() - Date.parse(`${i.derniere}T00:00:00Z`)) / JOUR) : null;
    const { derniere, ...ind } = i;
    return { clientId: c.id, nom: nom(c), secteur: c.sector, derniereEcriture: derniere, indicateurs: ind, ...santeDossier(ind) };
  }).sort((a, b) => a.note - b.note);
  return {
    dossiers,
    synthese: {
      total: dossiers.length,
      aJour: dossiers.filter((d) => d.etat === "A_JOUR").length,
      aSurveiller: dossiers.filter((d) => d.etat === "A_SURVEILLER").length,
      enRetard: dossiers.filter((d) => d.etat === "EN_RETARD").length,
      ecrituresEnAttente: dossiers.reduce((s, d) => s + d.indicateurs.ecrituresEnAttente, 0),
    },
  };
}

// ── Agent de pointage ────────────────────────────────────────────────────────
export async function lancerPointage(p: { cabinetId: string; clientId: string; exercice: string; seuil?: number; taille?: number; userId?: string | null }) {
  const client = await prismaSystem.client.findFirst({ where: { id: p.clientId, cabinetId: p.cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
  if (!client) return null;
  const brutes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: p.cabinetId, clientId: p.clientId, status: { not: "REJECTED" }, OR: [{ debitCompte: { startsWith: "6" } }, { debitCompte: { startsWith: "2" } }, { creditCompte: { startsWith: "7" } }] },
    select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true },
    take: 50_000,
  });
  const ecritures = brutes.map((b) => ({ ...b, date: normaliserDateISO(b.date) ?? b.date })).filter((e) => e.date.startsWith(p.exercice));
  const seuil = p.seuil && p.seuil > 0 ? p.seuil : 500_000;
  const ech = echantillon(ecritures, seuil, Math.min(200, Math.max(5, p.taille ?? 40)));
  const docs = await prismaSystem.document.findMany({ where: { cabinetId: p.cabinetId, clientId: p.clientId }, select: { id: true, originalName: true, fileName: true, ocrData: true }, take: 5000 });
  const pieces: Piece[] = docs.map((d) => {
    const f = (d.ocrData as { invoiceData?: { supplier?: string; invoiceNumber?: string; date?: string; totalTTC?: number } } | null)?.invoiceData;
    return { id: d.id, nom: d.originalName ?? d.fileName, fournisseur: f?.supplier ?? null, numero: f?.invoiceNumber ?? null, date: f?.date ? normaliserDateISO(f.date) : null, totalTTC: typeof f?.totalTTC === "number" ? f.totalTTC : null };
  }).filter((x) => x.totalTTC);
  const resultats = pointer(ech, pieces);
  const synthese = {
    population: ecritures.length, echantillon: ech.length, seuil,
    montantPopulation: Math.round(ecritures.reduce((s, e) => s + e.montant, 0)),
    montantEchantillon: Math.round(ech.reduce((s, e) => s + e.montant, 0)),
    justifiees: resultats.filter((r) => r.statut === "JUSTIFIEE").length,
    ecarts: resultats.filter((r) => r.statut === "ECART").length,
    nonJustifiees: resultats.filter((r) => r.statut === "NON_JUSTIFIEE").length,
    piecesLues: pieces.length,
  };
  const resultat = { exercice: p.exercice, client: nom(client), synthese, resultats };
  await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "POINTAGE", clientId: p.clientId, periode: p.exercice, resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return resultat;
}

// ── Agent risques d'audit (suggestion de risques) ────────────────────────────
export const RisquesSchema = z.object({
  synthese: z.string(),
  risques: z.array(z.object({
    risque: z.string(),
    cycle: z.string(),
    assertions: z.array(z.string()).default([]),
    niveau: z.enum(["ELEVE", "MOYEN", "FAIBLE"]),
    indices: z.string(),
    procedures: z.array(z.string()).default([]),
  })).default([]),
  risqueFraude: z.string().optional(),
});
export type Risques = z.infer<typeof RisquesSchema>;

export async function lancerRisquesAudit(p: { cabinetId: string; clientId: string; exercice: string; userId?: string | null }) {
  const ctx = await contexteDossier(p.cabinetId, p.clientId);
  if (!ctx) return null;
  const brutes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: p.cabinetId, clientId: p.clientId, status: { not: "REJECTED" } },
    select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true, source: true }, take: 100_000,
  });
  const ecritures = brutes.map((b) => ({ ...b, date: normaliserDateISO(b.date) ?? "" })).filter((e) => e.date.startsWith(p.exercice));
  const scorees = scorerEcritures(ecritures, { finExercice: `${p.exercice}-12-31` });
  const indices = {
    dossier: ctx.dossier,
    exercice: p.exercice,
    ratios: ratiosDepuisFlux(ecritures),
    carteDesRisquesParCycle: carteChaleur(scorees),
    ecrituresLesPlusRisquees: scorees.slice(0, 15).map((e) => ({ date: e.date, libelle: e.libelle, montant: e.montant, comptes: `${e.debitCompte}/${e.creditCompte}`, signaux: e.indicateurs.map((i) => i.libelle) })),
    activiteParMois: ctx.activiteParMois,
    demandesOuvertes: ctx.demandesOuvertes.length,
    derniereCloture: ctx.derniereCloture,
  };
  const brut = await completer(
    `Tu es associé d'un cabinet d'audit (normes ISA, SYSCOHADA révisé). À partir des indices chiffrés fournis, propose les risques d'anomalies significatives au niveau des assertions, comme le ferait un agent de suggestion de risques.
Réponds UNIQUEMENT en JSON : {"synthese": "3 lignes", "risques": [{"risque": "", "cycle": "", "assertions": ["Exhaustivité" | "Réalité" | "Évaluation" | "Séparation des exercices" | "Classement" | "Droits et obligations" | "Présentation"], "niveau": "ELEVE" | "MOYEN" | "FAIBLE", "indices": "quels chiffres du contexte fondent ce risque", "procedures": ["procédures d'audit en réponse"]}], "risqueFraude": "présomption de risque de fraude sur les produits et contournement des contrôles par la direction : appréciation"}.
Entre 4 et 10 risques. Chaque risque cite un indice précis du contexte ; n'invente aucun chiffre. L'auditeur reste seul juge.`,
    JSON.stringify(indices),
    { maxTokens: 3000, json: true, reglesCabinet: true, fonction: "agent-risques-audit", qualite: "elevee", masquer: [ctx.nomClient], contexte: { cabinetId: p.cabinetId, userId: p.userId ?? null } },
  );
  const risques = RisquesSchema.parse(JSON.parse(brut.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "")));
  const resultat = { exercice: p.exercice, client: ctx.nomClient, ...risques, ecrituresAnalysees: ecritures.length };
  await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "RISQUES_AUDIT", clientId: p.clientId, periode: p.exercice, resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return resultat;
}

// ── Agents personnalisés ─────────────────────────────────────────────────────
export async function lancerAgentPersonnalise(p: { cabinetId: string; agentId: string; clientId?: string | null; userId?: string | null }) {
  const agent = await prismaSystem.agentPersonnalise.findFirst({ where: { id: p.agentId, cabinetId: p.cabinetId } });
  if (!agent) return null;
  const systeme = `Tu es un agent de travail d'un cabinet d'expertise comptable (SYSCOHADA révisé, fiscalité sénégalaise par défaut), nommé « ${agent.nom} ».
Consignes du cabinet :
${agent.consignes}

Règles : appuie-toi uniquement sur le contexte JSON fourni ; n'invente aucun chiffre ; signale ce qui manque. Réponds en français, de façon structurée et brève, avec à la fin les actions concrètes proposées. Tu ne modifies rien : un collaborateur relit et décide.` + blocConnaissances(connaissancesPertinentes(await connaissancesDuCabinet(p.cabinetId), `${agent.nom} ${agent.description ?? ""} ${agent.consignes}`));
  const sorties: { clientId: string | null; dossier: string; texte: string }[] = [];
  const executer = async (clientId: string | null) => {
    const ctx = clientId ? await contexteDossier(p.cabinetId, clientId) : await contexteCabinet(p.cabinetId);
    if (!ctx) return;
    const dossier = clientId ? (ctx as { nomClient: string }).nomClient : "Cabinet";
    try {
      const texte = await completer(systeme, `Contexte (JSON) :\n${JSON.stringify(ctx)}`, { maxTokens: 1500, reglesCabinet: true, fonction: `agent-perso-${agent.id.slice(-6)}`, qualite: "standard", masquer: clientId ? [dossier] : [], contexte: { cabinetId: p.cabinetId, userId: p.userId ?? null } });
      sorties.push({ clientId, dossier, texte: texte.trim() });
    } catch (e) {
      sorties.push({ clientId, dossier, texte: `Échec : ${e instanceof Error ? e.message : "erreur"}` });
      if (e instanceof Error && /crédit|credit/i.test(e.message)) throw e;
    }
  };
  if (agent.portee === "CABINET") await executer(null);
  else if (agent.portee === "DOSSIER") { if (!p.clientId) throw new Error("Choisissez un dossier."); await executer(p.clientId); }
  else {
    const clients = await prismaSystem.client.findMany({ where: { cabinetId: p.cabinetId, isActive: true }, select: { id: true }, take: 25 });
    for (const c of clients) await executer(c.id);
  }
  await prismaSystem.agentPersonnalise.update({ where: { id: agent.id }, data: { dernierLancementAt: new Date() } });
  const resultat = { agent: agent.nom, portee: agent.portee, sorties };
  await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: `PERSO:${agent.id}`, clientId: p.clientId ?? null, periode: new Date().toISOString().slice(0, 7), resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return resultat;
}
