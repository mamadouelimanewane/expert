import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { estTypeMission, estTypePiece } from "@/lib/appels-offres/regles";

// Bibliothèque de soumission du cabinet : pièces administratives (avec
// expiration), références et CV des experts.
// GET    : tout, avec les pièces qui expirent sous 30 jours.
// POST   : { genre: "piece" | "reference" | "cv", ...champs }
// DELETE : ?genre=…&id=…
// POST { genre: "references-depuis-missions" } : propose des références à
//        partir des missions terminées du cabinet.

const s = (x: unknown, max = 300) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);
const d = (x: unknown) => (typeof x === "string" && !Number.isNaN(Date.parse(x)) ? new Date(x) : null);
const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const liste = (x: unknown) => (Array.isArray(x) ? x : typeof x === "string" ? x.split(/[,;\n]/) : []).map((v) => String(v).trim()).filter(Boolean).slice(0, 40);

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const [pieces, references, cvs] = await Promise.all([
    prisma.pieceCabinet.findMany({ orderBy: { expireLe: "asc" } }),
    prisma.referenceCabinet.findMany({ orderBy: { annee: "desc" }, take: 500 }),
    prisma.cvExpert.findMany({ orderBy: { anneesExperience: "desc" }, take: 200 }),
  ]);
  const dans30 = new Date(Date.now() + 30 * 86_400_000);
  const alertes = pieces.filter((p: { expireLe: Date | null }) => p.expireLe && p.expireLe <= dans30).length;
  return NextResponse.json({ pieces, references, cvs, alertes });
}

export async function POST(request: Request) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });

  if (b.genre === "piece") {
    if (!estTypePiece(b.type)) return NextResponse.json({ error: "Type de pièce inconnu." }, { status: 400 });
    const libelle = s(b.libelle, 200);
    if (!libelle) return NextResponse.json({ error: "Libellé obligatoire." }, { status: 400 });
    const p = await prisma.pieceCabinet.create({ data: { type: b.type, libelle, delivreeLe: d(b.delivreeLe), expireLe: d(b.expireLe), documentId: typeof b.documentId === "string" && /^[a-f0-9]{24}$/i.test(b.documentId) ? b.documentId : null } });
    return NextResponse.json({ piece: p }, { status: 201 });
  }
  if (b.genre === "reference") {
    const intitule = s(b.intitule); const client = s(b.client, 200);
    const annee = typeof b.annee === "number" ? Math.round(b.annee) : NaN;
    if (!intitule || !client || !(annee >= 1980 && annee <= new Date().getFullYear() + 1)) return NextResponse.json({ error: "Intitulé, client et année obligatoires." }, { status: 400 });
    if (!estTypeMission(b.typeMission)) return NextResponse.json({ error: "Type de mission inconnu." }, { status: 400 });
    const r = await prisma.referenceCabinet.create({ data: { intitule, client, annee, typeMission: b.typeMission, bailleur: s(b.bailleur, 120), secteur: s(b.secteur, 120), pays: (s(b.pays, 2) ?? "SN").toUpperCase(), montant: n(b.montant), description: s(b.description, 4000) } });
    return NextResponse.json({ reference: r }, { status: 201 });
  }
  if (b.genre === "cv") {
    const nom = s(b.nom, 120); const titre = s(b.titre, 200);
    if (!nom || !titre) return NextResponse.json({ error: "Nom et titre obligatoires." }, { status: 400 });
    const cv = await prisma.cvExpert.create({ data: { nom, titre, anneesExperience: Math.round(n(b.anneesExperience) ?? 0), diplomes: liste(b.diplomes), competences: liste(b.competences), langues: liste(b.langues), tauxJournalier: n(b.tauxJournalier), userId: typeof b.userId === "string" && /^[a-f0-9]{24}$/i.test(b.userId) ? b.userId : null } });
    return NextResponse.json({ cv }, { status: 201 });
  }
  if (b.genre === "references-depuis-missions") {
    const [missions, existantes] = await Promise.all([
      prisma.mission.findMany({ where: { status: "COMPLETED" }, select: { id: true, title: true, type: true, endDate: true, startDate: true, fixedPrice: true, client: { select: { companyName: true, firstName: true, lastName: true, sector: true, country: true } } }, take: 300 }),
      prisma.referenceCabinet.findMany({ where: { missionId: { not: null } }, select: { missionId: true } }),
    ]);
    const deja = new Set(existantes.map((e: { missionId: string | null }) => e.missionId));
    const correspondance: Record<string, string> = { AUDIT: "AUDIT", COMMISSARIAT_AUX_COMPTES: "CAC", CONSEIL: "CONSEIL", TENUE_COMPTABLE: "ASSISTANCE_COMPTABLE", DECLARATION_FISCALE: "ASSISTANCE_COMPTABLE" };
    type M = { id: string; title: string; type: string; endDate: Date | null; startDate: Date; fixedPrice: number | null; client: { companyName: string | null; firstName: string | null; lastName: string | null; sector: string | null; country: string } };
    const nouvelles = (missions as M[]).filter((m) => !deja.has(m.id));
    if (nouvelles.length) {
      await prisma.referenceCabinet.createMany({
        data: nouvelles.map((m) => ({
          intitule: m.title.slice(0, 300), client: m.client.companyName || `${m.client.firstName ?? ""} ${m.client.lastName ?? ""}`.trim() || "Client",
          typeMission: correspondance[m.type] ?? "AUTRE", secteur: m.client.sector, pays: (m.client.country || "SN").slice(0, 2),
          annee: (m.endDate ?? m.startDate).getFullYear(), montant: m.fixedPrice, missionId: m.id,
        })),
      });
    }
    return NextResponse.json({ ajoutees: nouvelles.length });
  }
  return NextResponse.json({ error: "Genre inconnu." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const u = new URL(request.url);
  const id = u.searchParams.get("id") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const genre = u.searchParams.get("genre");
  if (genre === "piece") await prisma.pieceCabinet.deleteMany({ where: { id } });
  else if (genre === "reference") await prisma.referenceCabinet.deleteMany({ where: { id } });
  else if (genre === "cv") await prisma.cvExpert.deleteMany({ where: { id } });
  else return NextResponse.json({ error: "Genre inconnu." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
