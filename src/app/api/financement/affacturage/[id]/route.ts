import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/financement/serveur";
import type { Cession } from "@/lib/financement/affacturage-serveur";

type Ctx = { params: Promise<{ id: string }> };
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const compte = z.string().regex(/^\d{3,10}$/);
const corps = z.object({
  inscriptionRccm: z.enum(["A_FAIRE", "FAITE", "SANS_OBJET"]).optional(),
  inscriptionRccmLe: jour.nullable().optional(),
  plafond: z.number().finite().min(0).max(1e13).optional(),
  actif: z.boolean().optional(),
  comptes: z.object({ banque: compte, clients: compte, affactureur: compte, retenue: compte, detteAvance: compte, commission: compte, interets: compte, tvaDeductible: compte }).partial().optional(),
  ajouterCessions: z.array(z.object({ date: jour, debiteur: z.string().trim().min(1).max(160), piece: z.string().trim().min(1).max(80), montant: z.number().finite().positive().max(1e13), echeance: jour })).max(200).optional(),
  statutCession: z.object({ id: z.string().max(60), statut: z.enum(["REMISE", "REGLEE", "IMPAYEE"]) }).optional(),
  retirerCession: z.string().max(60).optional(),
});

// PUT : inscription RCCM, comptes retenus, cessions remises à l'affactureur et leur dénouement.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const c = await prisma.contratAffacturage.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!c) return NextResponse.json({ error: "Contrat introuvable." }, { status: 404 });
  let cessions = Array.isArray(c.cessions) ? [...(c.cessions as Cession[])] : [];
  const deja = new Set(cessions.map((s) => s.piece));
  const doublons: string[] = [];
  for (const s of p.data.ajouterCessions ?? []) {
    if (deja.has(s.piece)) { doublons.push(s.piece); continue; }
    cessions.push({ id: randomUUID(), statut: "REMISE", ...s }); deja.add(s.piece);
  }
  if (p.data.statutCession) cessions = cessions.map((s) => (s.id === p.data.statutCession!.id ? { ...s, statut: p.data.statutCession!.statut } : s));
  if (p.data.retirerCession) cessions = cessions.filter((s) => s.id !== p.data.retirerCession);
  const { inscriptionRccmLe, ajouterCessions: _a, statutCession: _s, retirerCession: _r, comptes, ...reste } = p.data;
  await prisma.contratAffacturage.updateMany({ where: { id, cabinetId: session.cabinetId }, data: {
    ...reste, cessions,
    ...(comptes ? { comptes: { ...((c.comptes as object | null) ?? {}), ...comptes } } : {}),
    ...(inscriptionRccmLe !== undefined ? { inscriptionRccmLe: inscriptionRccmLe ? new Date(`${inscriptionRccmLe}T00:00:00Z`) : null } : {}),
    ...(reste.inscriptionRccm === "FAITE" && !c.inscriptionRccmLe && inscriptionRccmLe === undefined ? { inscriptionRccmLe: new Date() } : {}),
  } });
  return NextResponse.json({ ok: true, doublons });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.contratAffacturage.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Contrat introuvable." }, { status: 404 });
}
