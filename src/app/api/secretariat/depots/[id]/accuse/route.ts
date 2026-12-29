import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { lirePiece, stockerPiece } from "@/lib/stockage-pieces";
import { FORMATS_COURRIER, parDate, TAILLE_MAX_COURRIER } from "@/lib/secretariat/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";
import { nomFichierSur } from "@/lib/financement/salle-donnees";

type Ctx = { params: Promise<{ id: string }> };
type Accuse = { storageKey: string; nom: string; mimeType: string; empreinte: string; ajouteLe: string; parId: string };

// POST (multipart) : joint l'accusé de dépôt (PDF ou photo), avec référence et date de dépôt. L'empreinte SHA-256
// est conservée pour prouver que la pièce n'a pas changé. La déclaration passe à « déposée » si elle ne l'était pas.
export async function POST(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id) || !session.cabinetId) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await prisma.taxDeclaration.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, status: true, submittedDate: true } });
  if (!d) return NextResponse.json({ error: "Déclaration introuvable." }, { status: 404 });
  const form = await req.formData().catch(() => null);
  const f = form?.get("fichier");
  if (!(f instanceof File) || f.size === 0) return NextResponse.json({ error: "Joignez l'accusé de dépôt." }, { status: 400 });
  if (f.size > TAILLE_MAX_COURRIER) return NextResponse.json({ error: "Fichier trop lourd (15 Mo au plus)." }, { status: 413 });
  if (!FORMATS_COURRIER.includes(f.type)) return NextResponse.json({ error: "Format accepté : PDF, JPEG, PNG ou WebP." }, { status: 415 });
  const contenu = Buffer.from(await f.arrayBuffer());
  const stocke = await stockerPiece(contenu, f.name.slice(0, 200), f.type, { cabinetId: session.cabinetId, origine: "accuse-depot", declarationId: id });
  const accuse: Accuse = { storageKey: stocke.cle, nom: f.name.slice(0, 200), mimeType: f.type, empreinte: createHash("sha256").update(contenu).digest("hex"), ajouteLe: new Date().toISOString(), parId: session.id };
  const reference = String(form?.get("reference") ?? "").trim().slice(0, 120);
  const dateDepot = parDate(String(form?.get("dateDepot") ?? ""));
  if (dateDepot && dateDepot > new Date()) return NextResponse.json({ error: "La date de dépôt ne peut pas être dans le futur." }, { status: 400 });
  await prisma.taxDeclaration.updateMany({ where: { id, cabinetId: session.cabinetId }, data: {
    accuseDepot: accuse, ...(reference ? { reference } : {}),
    ...(["SUBMITTED", "VALIDATED"].includes(d.status) ? {} : { status: "SUBMITTED" }),
    ...(dateDepot ? { submittedDate: dateDepot } : d.submittedDate ? {} : { submittedDate: new Date() }),
  } });
  return NextResponse.json({ ok: true, empreinte: accuse.empreinte });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await prisma.taxDeclaration.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { accuseDepot: true } });
  const a = d?.accuseDepot as Accuse | null | undefined;
  if (!a?.storageKey) return NextResponse.json({ error: "Aucun accusé joint." }, { status: 404 });
  const p = await lirePiece(a.storageKey);
  if (!p) return NextResponse.json({ error: "Fichier indisponible." }, { status: 410 });
  return new Response(new Uint8Array(p.contenu), { headers: { "Content-Type": a.mimeType, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nomFichierSur(a.nom))}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
