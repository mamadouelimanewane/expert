import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { avancementTenue, rentabiliteDossier } from "@/lib/cabinet/rentabilite-dossier";
import { CYCLES } from "@/lib/compta/dossier-revision";

// Rentabilité de chaque dossier sur une année : lettres de mission, temps, facturation, encaissements, avancement.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getFullYear();
  const cab = session.cabinetId!;
  const debut = new Date(Date.UTC(annee, 0, 1)), fin = new Date(Date.UTC(annee + 1, 0, 1));
  const [clients, lettres, temps, users, factures, verrous, feuilles] = await Promise.all([
    prisma.client.findMany({ where: { cabinetId: cab, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true }, take: 2000 }),
    prisma.engagementLetter.findMany({ where: { cabinetId: cab, status: "SIGNEE", OR: [{ signedAt: { gte: debut, lt: fin } }, { signedAt: null, createdAt: { gte: debut, lt: fin } }] }, select: { clientId: true, fees: true } }),
    prisma.timeEntry.findMany({ where: { cabinetId: cab, date: { gte: debut, lt: fin }, clientId: { not: null } }, select: { clientId: true, userId: true, duration: true }, take: 100000 }),
    prisma.user.findMany({ where: { cabinetId: cab }, select: { id: true, costRate: true, firstName: true, lastName: true, email: true } }),
    prisma.invoice.findMany({ where: { cabinetId: cab, issueDate: { gte: debut, lt: fin }, status: { in: ["SENT", "OVERDUE", "PAID"] } }, select: { clientId: true, subtotal: true, total: true, status: true } }),
    prisma.periodeVerrouillee.findMany({ where: { cabinetId: cab, periode: { startsWith: String(annee) } }, select: { clientId: true } }),
    prisma.feuilleRevision.findMany({ where: { cabinetId: cab, exercice: annee, statut: "VALIDE" }, select: { clientId: true } }),
  ]);
  const cout = new Map(users.map((u) => [u.id, u.costRate]));
  const dossiers = clients.map((c) => {
    const t = temps.filter((x) => x.clientId === c.id);
    const heures = t.reduce((s, x) => s + x.duration, 0);
    const coutTemps = t.reduce((s, x) => s + x.duration * (cout.get(x.userId) ?? 0), 0);
    const heuresSansCout = t.filter((x) => !cout.get(x.userId)).reduce((s, x) => s + x.duration, 0);
    const f = factures.filter((x) => x.clientId === c.id);
    const honorairesPrevus = lettres.filter((x) => x.clientId === c.id).reduce((s, x) => s + (x.fees ?? 0), 0);
    const avancement = avancementTenue(verrous.filter((v) => v.clientId === c.id).length, 12, feuilles.filter((x) => x.clientId === c.id).length, CYCLES.length);
    const r = rentabiliteDossier({ honorairesPrevus, heures, coutTemps, heuresSansCout, factureHT: f.reduce((s, x) => s + x.subtotal, 0), encaisseTTC: f.filter((x) => x.status === "PAID").reduce((s, x) => s + x.total, 0), avancement });
    return { clientId: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Client", honorairesPrevus: Math.round(honorairesPrevus), heures: Math.round(heures * 10) / 10, coutTemps: Math.round(coutTemps), factureHT: Math.round(f.reduce((s, x) => s + x.subtotal, 0)), ...r };
  }).filter((d) => d.honorairesPrevus || d.heures || d.factureHT).sort((a, b) => b.aFacturer - a.aFacturer || a.marge - b.marge);
  const total = dossiers.reduce((s, d) => ({ prevus: s.prevus + d.honorairesPrevus, facture: s.facture + d.factureHT, cout: s.cout + d.coutTemps, aFacturer: s.aFacturer + d.aFacturer }), { prevus: 0, facture: 0, cout: 0, aFacturer: 0 });
  // Par collaborateur : heures, coût, et part du facturé de chaque dossier au prorata de ses heures sur ce dossier.
  const factureParDossier = new Map(dossiers.map((d) => [d.clientId, d.factureHT]));
  const heuresParDossier = new Map(dossiers.map((d) => [d.clientId, d.heures]));
  const parCollab = new Map<string, { heures: number; cout: number; production: number; dossiers: Set<string> }>();
  for (const t of temps) {
    if (!t.clientId || !heuresParDossier.has(t.clientId)) continue;
    const c = parCollab.get(t.userId) ?? { heures: 0, cout: 0, production: 0, dossiers: new Set<string>() };
    c.heures += t.duration; c.cout += t.duration * (cout.get(t.userId) ?? 0); c.dossiers.add(t.clientId);
    const h = heuresParDossier.get(t.clientId) || 0;
    if (h > 0) c.production += (factureParDossier.get(t.clientId) ?? 0) * (t.duration / h);
    parCollab.set(t.userId, c);
  }
  const noms = new Map(users.map((u) => [u.id, `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.email]));
  const collaborateurs = [...parCollab.entries()].map(([id, c]) => ({
    id, nom: noms.get(id) ?? "Collaborateur", heures: Math.round(c.heures * 10) / 10, cout: Math.round(c.cout), production: Math.round(c.production),
    marge: Math.round(c.production - c.cout), dossiers: c.dossiers.size, coutHoraireManquant: !cout.get(id),
  })).sort((a, b) => b.production - a.production);
  const encaisse = factures.filter((x) => x.status === "PAID").reduce((s, x) => s + x.total, 0);
  const factureTTC = factures.reduce((s, x) => s + x.total, 0);
  return NextResponse.json({ annee, dossiers, total: { ...total, encaisseTTC: Math.round(encaisse), resteAEncaisserTTC: Math.round(factureTTC - encaisse) }, collaborateurs });
}
