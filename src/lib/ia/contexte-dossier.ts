import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";

// ─────────────────────────────────────────────────────────────────────────────
// Contexte d'un dossier pour le collègue IA : ce qu'un collaborateur regarde
// avant de répondre ou de préparer un rendez-vous. Lecture seule, filtrée par
// cabinet, et limitée en volume pour rester dans un prompt raisonnable.
// ─────────────────────────────────────────────────────────────────────────────

const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) =>
  c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const jour = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

export async function contexteDossier(cabinetId: string, clientId: string) {
  const client = await prismaSystem.client.findFirst({
    where: { id: clientId, cabinetId },
    select: { id: true, companyName: true, firstName: true, lastName: true, sector: true, fiscalRegime: true, subjectToTva: true, healthScore: true, rating: true, city: true },
  });
  if (!client) return null;
  const depuis = new Date(Date.now() - 400 * 86_400_000);
  const [lignes, missions, declarations, demandes, factures, reunions, cloture, messages] = await Promise.all([
    prismaSystem.tpeJournal.findMany({ where: { cabinetId, clientId, status: { not: "REJECTED" }, createdAt: { gte: depuis } }, select: { date: true, montant: true, debitCompte: true, creditCompte: true, status: true }, take: 20_000 }),
    prismaSystem.mission.findMany({ where: { cabinetId, clientId, status: { in: ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] } }, select: { title: true, type: true, status: true, deadline: true }, take: 20 }),
    prismaSystem.taxDeclaration.findMany({ where: { cabinetId, clientId, dueDate: { gte: new Date(Date.now() - 60 * 86_400_000) } }, select: { type: true, period: true, dueDate: true, status: true, amount: true }, orderBy: { dueDate: "asc" }, take: 15 }),
    prismaSystem.clientRequest.findMany({ where: { cabinetId, clientId, statut: { not: "TRAITEE" } }, select: { titre: true, details: true, statut: true, echeance: true, relances: true }, take: 30 }),
    prismaSystem.invoice.findMany({ where: { cabinetId, clientId, status: { in: ["SENT", "OVERDUE"] } }, select: { invoiceNumber: true, total: true, dueDate: true, status: true }, take: 20 }),
    prismaSystem.meeting.findMany({ where: { cabinetId, clientId }, select: { title: true, startTime: true, notes: true }, orderBy: { startTime: "desc" }, take: 3 }),
    prismaSystem.agentRun.findFirst({ where: { cabinetId, clientId, type: "CLOTURE_MENSUELLE" }, orderBy: { createdAt: "desc" }, select: { periode: true, resultat: true, createdAt: true } }),
    prismaSystem.canal.findFirst({ where: { cabinetId, clientId, type: "CLIENT" }, select: { id: true } }).then((c) => c
      ? prismaSystem.messageCanal.findMany({ where: { cabinetId, canalId: c.id, supprimeAt: null }, select: { auteurNom: true, contenu: true, createdAt: true, interne: true }, orderBy: { createdAt: "desc" }, take: 15 })
      : []),
  ]);

  // Chiffre d'affaires, charges et trésorerie par mois, tirés des écritures.
  const parMois = new Map<string, { ventes: number; charges: number }>();
  let enAttente = 0;
  for (const l of lignes) {
    const d = normaliserDateISO(l.date);
    if (!d) continue;
    const m = d.slice(0, 7);
    const e = parMois.get(m) ?? { ventes: 0, charges: 0 };
    if (l.creditCompte.startsWith("7")) e.ventes += l.montant;
    if (l.debitCompte.startsWith("6")) e.charges += l.montant;
    parMois.set(m, e);
    if (l.status === "PENDING") enAttente++;
  }
  const mois = [...parMois.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([m, v]) => ({ mois: m, ventes: Math.round(v.ventes), charges: Math.round(v.charges) }));
  const clot = cloture?.resultat as { avancement?: number; controles?: { libelle: string; etat: string; detail: string }[]; propositions?: unknown[] } | undefined;

  return {
    nomClient: nom(client),
    dossier: { nom: nom(client), secteur: client.sector, ville: client.city, regimeFiscal: client.fiscalRegime, assujettiTva: client.subjectToTva, scoreSante: client.healthScore, notation: client.rating },
    activiteParMois: mois,
    ecrituresEnAttente: enAttente,
    missionsEnCours: missions.map((m) => ({ ...m, deadline: jour(m.deadline) })),
    declarations: declarations.map((d) => ({ ...d, dueDate: jour(d.dueDate) })),
    demandesOuvertes: demandes.map((d) => ({ titre: d.titre ?? d.details.slice(0, 80), statut: d.statut, echeance: jour(d.echeance), relances: d.relances })),
    facturesHonorairesImpayees: factures.map((f) => ({ ...f, dueDate: jour(f.dueDate) })),
    dernieresReunions: reunions.map((r) => ({ titre: r.title, date: jour(r.startTime), compteRendu: r.notes?.slice(0, 1500) ?? null })),
    derniereCloture: clot ? { periode: cloture!.periode, avancement: clot.avancement, pointsOuverts: (clot.controles ?? []).filter((c) => c.etat === "a_faire").map((c) => `${c.libelle} : ${c.detail}`), ecrituresProposees: clot.propositions?.length ?? 0 } : null,
    derniersMessages: (messages as { auteurNom: string; contenu: string; createdAt: Date; interne: boolean }[]).reverse().map((m) => ({ de: m.auteurNom, le: jour(m.createdAt), interne: m.interne, texte: m.contenu.slice(0, 400) })),
  };
}

/** Vue d'ensemble du cabinet : ce qui presse, tous dossiers confondus. */
export async function contexteCabinet(cabinetId: string) {
  const maintenant = new Date();
  const dans15 = new Date(Date.now() + 15 * 86_400_000);
  const [declarations, demandes, factures, clients, attente] = await Promise.all([
    prismaSystem.taxDeclaration.findMany({ where: { cabinetId, status: { in: ["DRAFT", "PENDING"] }, dueDate: { lte: dans15 } }, select: { type: true, period: true, dueDate: true, clientId: true }, orderBy: { dueDate: "asc" }, take: 40 }),
    prismaSystem.clientRequest.findMany({ where: { cabinetId, statut: { in: ["ENVOYEE", "A_REVOIR"] }, echeance: { lt: maintenant } }, select: { titre: true, details: true, clientId: true, echeance: true }, take: 40 }),
    prismaSystem.invoice.findMany({ where: { cabinetId, status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: maintenant } }, select: { invoiceNumber: true, total: true, clientId: true, dueDate: true }, take: 40 }),
    prismaSystem.client.findMany({ where: { cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true }, take: 2000 }),
    prismaSystem.tpeJournal.groupBy({ by: ["clientId"], where: { cabinetId, status: "PENDING" }, _count: { _all: true } }).catch(() => [] as { clientId: string; _count: { _all: number } }[]),
  ]);
  const noms = new Map(clients.map((c) => [c.id, nom(c)]));
  return {
    nombreDossiers: clients.length,
    declarationsDansLes15Jours: declarations.map((d) => ({ dossier: noms.get(d.clientId) ?? "?", type: d.type, periode: d.period, echeance: jour(d.dueDate) })),
    demandesEnRetard: demandes.map((d) => ({ dossier: noms.get(d.clientId) ?? "?", demande: d.titre ?? d.details.slice(0, 80), echeance: jour(d.echeance) })),
    honorairesEnRetard: factures.map((f) => ({ dossier: noms.get(f.clientId) ?? "?", facture: f.invoiceNumber, montant: f.total, echeance: jour(f.dueDate) })),
    ecrituresAValiderParDossier: attente.map((a) => ({ dossier: noms.get(a.clientId) ?? "?", nombre: a._count._all })).sort((a, b) => b.nombre - a.nombre).slice(0, 15),
  };
}
