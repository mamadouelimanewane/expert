import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { fraicheur } from "@/lib/fiscalite/recherche-sourcee";

// Base documentaire de l'assistant fiscal sourcé : textes déposés par le
// cabinet (collés, .txt ou PDF avec couche texte).

const SOURCES = ["CGI", "LPF", "OHADA", "CONVENTION", "CIRCULAIRE", "LOI_FINANCES", "DOCTRINE", "INTERNE", "AUTRE"];
const TAILLE_MAX = 15 * 1024 * 1024;
const ROLES_VERIFICATION = ["ADMIN", "EXPERT"];

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const textes = await prisma.texteReference.findMany({
    where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" },
    select: { id: true, titre: true, source: true, reference: true, url: true, updatedAt: true, contenu: true, version: true, enVigueurDu: true, verifieLe: true },
  });
  return NextResponse.json({ sources: SOURCES, textes: textes.map(({ contenu, ...t }) => ({ ...t, caracteres: contenu.length, fraicheur: fraicheur(t.verifieLe) })), peutVerifier: ROLES_VERIFICATION.includes(session.role ?? "") });
}

async function texteDuPdf(contenu: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const pdf = new PDFParse({ data: new Uint8Array(contenu) });
  try { return (await pdf.getText()).text ?? ""; } finally { await pdf.destroy().catch(() => undefined); }
}

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (Number(req.headers.get("content-length")) > TAILLE_MAX * 1.5) return NextResponse.json({ error: "Fichier trop volumineux (15 Mo maximum)." }, { status: 413 });
  const form = await req.formData();
  const titre = String(form.get("titre") ?? "").trim().slice(0, 200);
  const source = String(form.get("source") ?? "AUTRE");
  const reference = String(form.get("reference") ?? "").trim().slice(0, 200) || null;
  const url = String(form.get("url") ?? "").trim().slice(0, 500) || null;
  const version = String(form.get("version") ?? "").trim().slice(0, 120) || null;
  const vigueur = String(form.get("enVigueurDu") ?? "").trim();
  const enVigueurDu = /^\d{4}-\d{2}-\d{2}$/.test(vigueur) ? new Date(`${vigueur}T00:00:00Z`) : null;
  if (titre.length < 3) return NextResponse.json({ error: "Donnez un titre au texte." }, { status: 400 });
  if (!SOURCES.includes(source)) return NextResponse.json({ error: "Source inconnue." }, { status: 400 });
  if (url && !/^https?:\/\//i.test(url)) return NextResponse.json({ error: "Adresse web invalide." }, { status: 400 });
  let contenu = String(form.get("contenu") ?? "");
  const fichier = form.get("fichier");
  if (fichier instanceof File && fichier.size > 0) {
    if (fichier.size > TAILLE_MAX) return NextResponse.json({ error: "Fichier trop volumineux (15 Mo maximum)." }, { status: 400 });
    const buf = Buffer.from(await fichier.arrayBuffer());
    if (fichier.type === "application/pdf" || /\.pdf$/i.test(fichier.name)) {
      try { contenu = await texteDuPdf(buf); } catch { return NextResponse.json({ error: "PDF illisible." }, { status: 400 }); }
      if (contenu.trim().length < 200) return NextResponse.json({ error: "Ce PDF n'a pas de couche texte (document scanné) : collez le texte ou utilisez un PDF texte." }, { status: 400 });
    } else if (/^text\//.test(fichier.type) || /\.(txt|md)$/i.test(fichier.name)) {
      contenu = buf.toString("utf8");
    } else return NextResponse.json({ error: "Formats acceptés : PDF texte, .txt, ou texte collé." }, { status: 400 });
  }
  contenu = contenu.replace(/\u0000/g, "").trim();
  if (contenu.length < 50) return NextResponse.json({ error: "Texte trop court." }, { status: 400 });
  if (contenu.length > 3_000_000) return NextResponse.json({ error: "Texte trop long (3 millions de caractères au plus) : découpez-le." }, { status: 400 });
  const t = await prisma.texteReference.create({ data: { cabinetId: session.cabinetId, titre, source, reference, url, version, enVigueurDu, contenu, creeParId: session.id } });
  return NextResponse.json({ id: t.id, caracteres: contenu.length }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Texte invalide." }, { status: 400 });
  const r = await prisma.texteReference.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Texte introuvable." }, { status: 404 });
}

// PATCH ?id=… { action: "verifier" } : un expert atteste que le texte est la version en vigueur.
export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!ROLES_VERIFICATION.includes(session.role ?? "")) return NextResponse.json({ error: "Réservé aux experts et à l'administrateur." }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Texte invalide." }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as { action?: string; version?: string };
  if (b.action !== "verifier") return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  const data: { verifieLe: Date; verifieParId: string; version?: string } = { verifieLe: new Date(), verifieParId: session.id };
  if (typeof b.version === "string" && b.version.trim()) data.version = b.version.trim().slice(0, 120);
  const r = await prisma.texteReference.updateMany({ where: { id, cabinetId: session.cabinetId }, data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Texte introuvable." }, { status: 404 });
}
