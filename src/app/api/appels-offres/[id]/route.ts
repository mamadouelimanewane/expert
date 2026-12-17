import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import {
  calculOffreFinanciere, conformite, estStatut, estTypeMission, estTypePiece, scoreGoNoGo,
  type Criteres, type LigneFinanciere, type PieceExigee,
} from "@/lib/appels-offres/regles";

type Params = { params: Promise<{ id: string }> };

// Détail d'un appel d'offres : conformité administrative et score go / no-go
// recalculés à chaque lecture (les pièces du cabinet expirent avec le temps).

async function charger(id: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return prisma.appelOffre.findUnique({ where: { id } });
}

export async function GET(_r: Request, { params }: Params) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const ao = await charger(id);
  if (!ao) return NextResponse.json({ error: "Appel d'offres introuvable." }, { status: 404 });

  const [pieces, references, cvs] = await Promise.all([
    prisma.pieceCabinet.findMany({ select: { id: true, type: true, libelle: true, expireLe: true } }),
    prisma.referenceCabinet.findMany({ orderBy: { annee: "desc" }, take: 500 }),
    prisma.cvExpert.findMany({ orderBy: { anneesExperience: "desc" }, take: 200 }),
  ]);
  const aujourdHui = new Date();
  const exigees = (Array.isArray(ao.piecesExigees) ? ao.piecesExigees : []) as PieceExigee[];
  const conf = conformite(exigees, pieces, ao.dateLimite, aujourdHui);
  const decision = scoreGoNoGo({
    typeMission: ao.typeMission, bailleur: ao.bailleur, dateLimite: ao.dateLimite, criteres: (ao.criteres ?? null) as Criteres | null,
    references, cvs, conformiteAdministrative: conf, aujourdHui,
  });
  const financiere = ao.offreFinanciere && typeof ao.offreFinanciere === "object" ? calculOffreFinanciere(ao.offreFinanciere as Parameters<typeof calculOffreFinanciere>[0]) : null;
  return NextResponse.json({ appelOffre: ao, conformite: conf, decision, financiere, references, cvs });
}

export async function PATCH(request: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  const ao = await charger(id);
  if (!ao) return NextResponse.json({ error: "Appel d'offres introuvable." }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  const txt = (k: string, max: number) => { if (k in b) data[k] = typeof b[k] === "string" && (b[k] as string).trim() ? (b[k] as string).trim().slice(0, max) : null; };
  ["titre", "acheteur"].forEach((k) => { if (typeof b[k] === "string" && (b[k] as string).trim()) data[k] = (b[k] as string).trim().slice(0, 300); });
  txt("bailleur", 120); txt("reference", 120); txt("source", 500); txt("termesReference", 100_000); txt("attributaire", 200); txt("motifResultat", 2000);
  if ("dateLimite" in b) data.dateLimite = typeof b.dateLimite === "string" && !Number.isNaN(Date.parse(b.dateLimite)) ? new Date(b.dateLimite) : null;
  for (const k of ["montantEstime", "dureeJours", "prixPropose", "prixGagnant"]) if (k in b) data[k] = typeof b[k] === "number" && Number.isFinite(b[k]) && (b[k] as number) >= 0 ? b[k] : null;
  if ("typeMission" in b) { if (!estTypeMission(b.typeMission)) return NextResponse.json({ error: "Type de mission inconnu." }, { status: 400 }); data.typeMission = b.typeMission; }
  if ("statut" in b) {
    if (!estStatut(b.statut)) return NextResponse.json({ error: "Statut inconnu." }, { status: 400 });
    data.statut = b.statut;
    if (b.statut === "SOUMIS" && !ao.soumisLe) data.soumisLe = new Date();
  }
  if ("piecesExigees" in b) {
    if (!Array.isArray(b.piecesExigees)) return NextResponse.json({ error: "Liste de pièces invalide." }, { status: 400 });
    data.piecesExigees = b.piecesExigees.slice(0, 60).flatMap((p) => {
      const x = p as Record<string, unknown>;
      const libelle = typeof x.libelle === "string" ? x.libelle.trim().slice(0, 200) : "";
      const type = x.type === "OFFRE" || estTypePiece(x.type) ? x.type : "OFFRE";
      return libelle ? [{ libelle, type, fournie: x.fournie === true }] : [];
    });
  }
  if ("criteres" in b && b.criteres && typeof b.criteres === "object") data.criteres = b.criteres;
  if ("offreTechnique" in b) {
    const sections = Array.isArray((b.offreTechnique as { sections?: unknown })?.sections) ? (b.offreTechnique as { sections: unknown[] }).sections : null;
    if (!sections) return NextResponse.json({ error: "Offre technique invalide." }, { status: 400 });
    data.offreTechnique = { ...(ao.offreTechnique as object ?? {}), sections: sections.slice(0, 30).map((s) => ({ titre: String((s as { titre?: unknown }).titre ?? "").slice(0, 200), contenu: String((s as { contenu?: unknown }).contenu ?? "").slice(0, 40_000) })) };
  }
  if ("offreFinanciere" in b) {
    const o = b.offreFinanciere as { lignes?: unknown; fraisRemboursables?: unknown; tauxTva?: unknown; remisePourcent?: unknown };
    if (!o || !Array.isArray(o.lignes)) return NextResponse.json({ error: "Offre financière invalide." }, { status: 400 });
    const lignes: LigneFinanciere[] = o.lignes.slice(0, 40).map((l) => {
      const x = l as Record<string, unknown>;
      const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
      return { profil: String(x.profil ?? "").slice(0, 120), jours: n(x.jours), taux: n(x.taux), coutJournalier: typeof x.coutJournalier === "number" ? n(x.coutJournalier) : null };
    });
    const offre = { lignes, fraisRemboursables: Number(o.fraisRemboursables) || 0, tauxTva: [0, 18].includes(Number(o.tauxTva)) ? Number(o.tauxTva) : 18, remisePourcent: Number(o.remisePourcent) || 0 };
    data.offreFinanciere = offre;
    data.prixPropose = calculOffreFinanciere(offre).totalHT;
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  await prisma.appelOffre.update({ where: { id: ao.id }, data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_r: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  const ao = await charger(id);
  if (!ao) return NextResponse.json({ error: "Appel d'offres introuvable." }, { status: 404 });
  await prisma.appelOffre.delete({ where: { id: ao.id } });
  return NextResponse.json({ ok: true });
}
