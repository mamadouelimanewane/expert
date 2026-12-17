import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { estTypeMission, piecesStandard, statistiques } from "@/lib/appels-offres/regles";
import { lireAvis } from "@/lib/appels-offres/ia";

// GET  : appels d'offres du cabinet + statistiques de succès.
// POST : { texteAvis } → lecture de l'avis par l'IA puis création ;
//        ou { titre, acheteur, typeMission, … } → création manuelle.

export const maxDuration = 60;

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const aos = await prisma.appelOffre.findMany({
    orderBy: [{ dateLimite: "asc" }, { createdAt: "desc" }],
    select: { id: true, titre: true, acheteur: true, bailleur: true, typeMission: true, statut: true, dateLimite: true, montantEstime: true, prixPropose: true, prixGagnant: true, decision: true, createdAt: true },
    take: 500,
  });
  return NextResponse.json({ appelsOffres: aos, statistiques: statistiques(aos) });
}

const texte = (x: unknown, max = 300) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);
const nombre = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const date = (x: unknown) => (typeof x === "string" && !Number.isNaN(Date.parse(x)) ? new Date(x) : null);

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });

  if (typeof body.texteAvis === "string") {
    const avis = body.texteAvis.trim();
    if (avis.length < 80) return NextResponse.json({ error: "Collez le texte complet de l'avis ou des termes de référence." }, { status: 400 });
    const lu = await lireAvis(avis);
    if (!lu.ok) return NextResponse.json({ error: lu.message }, { status: 503 });
    const v = lu.valeur;
    const ao = await prisma.appelOffre.create({
      data: {
        titre: v.titre.slice(0, 300), acheteur: v.acheteur.slice(0, 200), bailleur: v.bailleur, pays: (v.pays || "SN").slice(0, 2).toUpperCase(),
        typeMission: v.typeMission, reference: v.reference, source: texte(body.source, 500), dateLimite: date(v.dateLimite),
        montantEstime: v.montantEstime, dureeJours: v.dureeJours ? Math.round(v.dureeJours) : null, statut: "ETUDE", termesReference: avis.slice(0, 100_000),
        criteres: { referencesExigees: v.referencesExigees, anneesReference: v.anneesReference, expertsCles: v.expertsCles, remarques: v.remarques },
        piecesExigees: v.piecesExigees.length ? v.piecesExigees.map((p) => ({ ...p, fournie: false })) : piecesStandard(),
        createdById: session.id,
      },
      select: { id: true },
    });
    return NextResponse.json({ id: ao.id, lecture: "IA" }, { status: 201 });
  }

  const titre = texte(body.titre); const acheteur = texte(body.acheteur, 200);
  if (!titre || !acheteur) return NextResponse.json({ error: "Intitulé et autorité contractante obligatoires." }, { status: 400 });
  if (!estTypeMission(body.typeMission)) return NextResponse.json({ error: "Type de mission inconnu." }, { status: 400 });
  const ao = await prisma.appelOffre.create({
    data: {
      titre, acheteur, bailleur: texte(body.bailleur, 120), pays: (texte(body.pays, 2) ?? "SN").toUpperCase(), typeMission: body.typeMission,
      reference: texte(body.reference, 120), source: texte(body.source, 500), dateLimite: date(body.dateLimite),
      montantEstime: nombre(body.montantEstime), dureeJours: nombre(body.dureeJours), statut: "VEILLE",
      termesReference: texte(body.termesReference, 100_000), piecesExigees: piecesStandard(), createdById: session.id,
    },
    select: { id: true },
  });
  return NextResponse.json({ id: ao.id }, { status: 201 });
}
