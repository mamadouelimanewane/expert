import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { isDeLExercice, tvaDuMois } from "@/lib/compta/fiscal-journal";
import { echeanceTVA } from "@/lib/ohada/tax-deadlines";
import { chargerParametres } from "@/lib/compta/serveur";

// Projets de déclaration TVA (mois) et IS (exercice) calculés sur les écritures validées du journal.
// GET ?clientId&type=TVA&periode=AAAA-MM[&creditAnterieur] | type=IS&exercice=AAAA[&reintegrations&deductions]
// POST : enregistre le projet dans le suivi des déclarations (brouillon, jamais un dépôt).
async function calculer(clientId: string, type: "TVA" | "IS", periode: string, opts: { creditAnterieur?: number; reintegrations?: number; deductions?: number }) {
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { country: true, sector: true, fiscalRegime: true } });
  if (!client) return null;
  if (type === "TVA") {
    const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, date: { gte: new Date(`${periode}-01T00:00:00Z`), lt: new Date(Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 1)) } }, select: { compte: true, debit: true, credit: true, ecritureId: true }, take: 100000 });
    const an = await prisma.ecritureComptable.findMany({ where: { id: { in: [...new Set(lignes.map((l) => l.ecritureId))] }, origine: "A_NOUVEAUX" }, select: { id: true } });
    const exclues = new Set(an.map((e) => e.id));
    const params = await chargerParametres(clientId);
    const calc = tvaDuMois(lignes.filter((l) => !exclues.has(l.ecritureId)), opts.creditAnterieur, { prorata: params.fiscalite.prorata, regime: params.fiscalite.regimeTVA, taux: params.tauxTVA, compteTvaRetenue: params.comptes.tvaRetenueClients });
    const [a, m] = periode.split("-").map(Number);
    const echeance = echeanceTVA({ country: client.country, sector: client.sector }, m === 12 ? a + 1 : a, m === 12 ? 0 : m);
    return { type, periode, client, calcul: calc, montant: calc.tvaDue, echeance, ecritures: new Set(lignes.map((l) => l.ecritureId)).size };
  }
  const exercice = Number(periode);
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "6", lt: "9" } }, select: { compte: true, debit: true, credit: true }, take: 200000 });
  const calc = isDeLExercice(lignes, { pays: client.country, secteur: client.sector, regime: client.fiscalRegime, reintegrations: opts.reintegrations, deductions: opts.deductions });
  return { type, periode: String(exercice), client, calcul: calc, montant: calc.simulation?.isDu ?? null, echeance: new Date(Date.UTC(exercice + 1, 3, 30)), echeanceAConfirmer: true, ecritures: lignes.length };
}

const q = z.object({ clientId: zId, type: z.enum(["TVA", "IS"]), periode: z.string().regex(/^\d{4}(-\d{2})?$/), creditAnterieur: z.coerce.number().min(0).optional(), reintegrations: z.coerce.number().min(0).optional(), deductions: z.coerce.number().min(0).optional() })
  .refine((v) => (v.type === "TVA" ? /^\d{4}-\d{2}$/ : /^\d{4}$/).test(v.periode), { message: "Période : AAAA-MM pour la TVA, AAAA pour l'IS." });

export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const p = q.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const r = await calculer(p.data.clientId, p.data.type, p.data.periode, p.data);
  return r ? NextResponse.json(r) : NextResponse.json({ error: "Client introuvable." }, { status: 404 });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = q.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const r = await calculer(p.data.clientId, p.data.type, p.data.periode, p.data);
  if (!r) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (!r.ecritures) return NextResponse.json({ error: "Aucune écriture validée sur la période." }, { status: 400 });
  const notes = `Projet calculé le ${new Date().toISOString().slice(0, 10)} depuis le journal comptable validé (${r.ecritures} ${r.type === "TVA" ? "écritures" : "lignes"}) : ${JSON.stringify(r.calcul)}${"echeanceAConfirmer" in r ? " — échéance à confirmer selon le pays" : ""}`;
  const existante = await prisma.taxDeclaration.findFirst({ where: { clientId: p.data.clientId, type: r.type, period: r.periode } });
  if (existante && !["DRAFT", "REJECTED"].includes(existante.status)) return NextResponse.json({ error: `La déclaration ${r.type} ${r.periode} est déjà ${existante.status === "PENDING" ? "en cours" : "déposée"} : elle n'est pas modifiée.` }, { status: 409 });
  const data = { amount: r.montant, dueDate: r.echeance, calculationNotes: notes.slice(0, 4000), status: "DRAFT" as const };
  const d = existante
    ? await prisma.taxDeclaration.update({ where: { id: existante.id }, data })
    : await prisma.taxDeclaration.create({ data: { ...data, type: r.type, period: r.periode, clientId: p.data.clientId, cabinetId: session.cabinetId } });
  return NextResponse.json({ declaration: d, misAJour: !!existante }, { status: existante ? 200 : 201 });
}
