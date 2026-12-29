import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { refusDemonstration, requireStaff } from "@/lib/api-auth";
import { DUREES_LIEN_JOURS, nouveauJeton } from "@/lib/financement/salle-donnees";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const corps = z.object({
  destinataire: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  jours: z.number().int().refine((j) => (DUREES_LIEN_JOURS as readonly number[]).includes(j), "Durée non prévue."),
  telechargement: z.boolean().default(true),
});

// POST : crée un lien nominatif. Le jeton n'est renvoyé qu'une fois : seule son empreinte est conservée.
export async function POST(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const refus = refusDemonstration(session);
  if (refus) return refus;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const s = await prisma.salleDonnees.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, documentIds: true } });
  if (!s) return NextResponse.json({ error: "Salle introuvable." }, { status: 404 });
  if (!s.documentIds.length) return NextResponse.json({ error: "Ajoutez au moins un document avant de partager la salle." }, { status: 409 });
  const { jeton, empreinte } = nouveauJeton();
  const lien = await prisma.lienSalleDonnees.create({ data: {
    cabinetId: session.cabinetId, salleId: s.id, destinataire: p.data.destinataire, email: p.data.email || null, jetonEmpreinte: empreinte,
    expireLe: new Date(Date.now() + p.data.jours * 86_400_000), telechargement: p.data.telechargement, journal: [], creeParId: session.id,
  } });
  const origine = new URL(req.url).origin;
  return NextResponse.json({ lien: { id: lien.id, expireLe: lien.expireLe }, url: `${origine}/externe/salle/${jeton}` }, { status: 201 });
}

// DELETE ?lienId= : révoque un lien (il cesse aussitôt de fonctionner).
export async function DELETE(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  const lienId = new URL(req.url).searchParams.get("lienId") ?? "";
  if (!OBJECT_ID.test(id) || !OBJECT_ID.test(lienId)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.lienSalleDonnees.updateMany({ where: { id: lienId, salleId: id, cabinetId: session.cabinetId, revoqueLe: null }, data: { revoqueLe: new Date() } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Lien introuvable ou déjà révoqué." }, { status: 404 });
}
