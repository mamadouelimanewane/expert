import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";

// Relevé de compte d'un tiers (toutes ses lignes, solde progressif) et modification de sa fiche.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const t = await prisma.tiersComptable.findFirst({ where: { id } });
  if (!t) return NextResponse.json({ error: "Tiers introuvable." }, { status: 404 });
  const nonLettrees = new URL(req.url).searchParams.get("nonLettrees") === "1";
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId: t.clientId, tiersId: id, ...(nonLettrees ? { lettrage: null } : {}) }, orderBy: { date: "asc" }, take: 5000 });
  const ecr = await prisma.ecritureComptable.findMany({ where: { id: { in: [...new Set(lignes.map((l) => l.ecritureId))] } }, select: { id: true, journal: true, numero: true, piece: true } });
  let solde = 0;
  return NextResponse.json({ tiers: t, lignes: lignes.map((l) => { solde += l.debit - l.credit; const e = ecr.find((x) => x.id === l.ecritureId); return { ...l, journal: e?.journal, numero: e?.numero, piece: e?.piece, solde: Math.round(solde * 100) / 100 }; }) });
}

const maj = z.object({ nonResident: z.boolean().optional(), nom: z.string().trim().min(1).max(120).optional(), telephone: z.string().trim().max(30).nullable().optional(), email: z.string().trim().email().nullable().optional().or(z.literal("")), ninea: z.string().trim().max(30).nullable().optional(), delaiPaiementJours: z.number().int().min(0).max(365).optional(), actif: z.boolean().optional() });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const p = maj.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const r = await prisma.tiersComptable.updateMany({ where: { id }, data: { ...p.data, email: p.data.email === "" ? null : p.data.email } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Tiers introuvable." }, { status: 404 });
}
