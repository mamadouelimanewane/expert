import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { syntheseEtablissements } from "@/lib/compta/etablissements";

export const maxDuration = 60;

// GET : établissements du dossier et, pour l'exercice, résultat et balance par établissement, contrôle des comptes de liaison.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const etablissements = await prisma.etablissement.findMany({ where: { clientId }, orderBy: { code: "asc" } });
  if (u.searchParams.get("liste") === "1") return NextResponse.json({ etablissements });
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", origine: { not: "A_NOUVEAUX" } }, select: { id: true, etablissementId: true }, take: 200000 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, ecritureId: { in: ecritures.map((e) => e.id) } }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 });
  const nonRattachees = ecritures.filter((e) => !e.etablissementId).length;
  return NextResponse.json({ etablissements, synthese: syntheseEtablissements(lignes, new Map(ecritures.map((e) => [e.id, e.etablissementId])), etablissements), ecritures: ecritures.length, nonRattachees });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, code: z.string().trim().regex(/^[A-Z0-9_-]{1,12}$/i, "Code : 12 lettres ou chiffres au plus."), libelle: z.string().trim().min(2).max(120), adresse: z.string().trim().max(300).optional() }),
  z.object({ action: z.literal("modifier"), clientId: zId, id: zId, libelle: z.string().trim().min(2).max(120), adresse: z.string().trim().max(300).optional(), actif: z.boolean() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (b.action === "creer") {
    const code = b.code.toUpperCase();
    if (await prisma.etablissement.findFirst({ where: { clientId: b.clientId, code }, select: { id: true } })) return NextResponse.json({ error: "Ce code existe déjà dans le dossier." }, { status: 409 });
    const x = await prisma.etablissement.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, code, libelle: b.libelle, adresse: b.adresse ?? null } });
    return NextResponse.json(x, { status: 201 });
  }
  const r = await prisma.etablissement.updateMany({ where: { id: b.id, clientId: b.clientId }, data: { libelle: b.libelle, adresse: b.adresse ?? null, actif: b.actif } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Établissement introuvable." }, { status: 404 });
}
