import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody, normaliserDateISO } from "@/lib/validation";
import { annexesRequises, balanceDepuisEcritures, controlerEtats } from "@/lib/audit/controle-etats";

// Contrôle des états financiers et des annexes d'un dossier à une date
// d'arrêté ; les informations d'annexe cochées sont enregistrées (AgentRun
// de type CONTROLE_ANNEXES, une ligne par dossier et date).

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const TYPE = "CONTROLE_ANNEXES";

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const date = u.searchParams.get("date") ?? "";
  if (!objectId.safeParse(clientId).success || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Dossier et date d'arrêté requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const lignes = (await prisma.tpeJournal.findMany({
    where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } },
    select: { date: true, montant: true, debitCompte: true, creditCompte: true }, take: 100_000,
  })).map((l) => ({ ...l, date: normaliserDateISO(l.date) ?? "" })).filter((l) => l.date);
  const { soldes, totalDebit, totalCredit } = balanceDepuisEcritures(lignes, date);
  const etat = await prisma.agentRun.findFirst({ where: { cabinetId: session.cabinetId, type: TYPE, clientId, periode: date }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({
    nbEcritures: lignes.length,
    controles: controlerEtats(soldes, { totalDebit, totalCredit }),
    annexes: annexesRequises(soldes),
    cochees: ((etat?.resultat as { cochees?: string[] } | null)?.cochees) ?? [],
    notes: ((etat?.resultat as { notes?: Record<string, string> } | null)?.notes) ?? {},
  });
}

const sauvegarde = z.object({ clientId: objectId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), cochees: z.array(z.string().max(40)).max(50), notes: z.record(z.string(), z.string().max(2000)).optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, sauvegarde);
  if (invalid) return invalid;
  const client = await prisma.client.findFirst({ where: { id: data.clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const existant = await prisma.agentRun.findFirst({ where: { cabinetId: session.cabinetId, type: TYPE, clientId: data.clientId, periode: data.date } });
  const resultat = { cochees: data.cochees, notes: data.notes ?? {}, parId: session.id, le: new Date().toISOString() };
  if (existant) await prisma.agentRun.update({ where: { id: existant.id }, data: { resultat } });
  else await prisma.agentRun.create({ data: { cabinetId: session.cabinetId, type: TYPE, clientId: data.clientId, periode: data.date, resultat, lanceParId: session.id } });
  return NextResponse.json({ ok: true });
}
