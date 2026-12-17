import { NextResponse } from "next/server";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { redigerOffreTechnique } from "@/lib/appels-offres/ia";

type Params = { params: Promise<{ id: string }> };

// Première version de l'offre technique, rédigée par l'IA à partir des termes
// de référence, des références et des CV du cabinet. Elle remplace la version
// en cours : le collaborateur la relit et la complète ensuite.

export const maxDuration = 120;

export async function POST(_r: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Appel d'offres introuvable." }, { status: 404 });
  const ao = await prisma.appelOffre.findUnique({ where: { id } });
  if (!ao) return NextResponse.json({ error: "Appel d'offres introuvable." }, { status: 404 });
  if (!ao.termesReference || ao.termesReference.length < 80) {
    return NextResponse.json({ error: "Collez d'abord les termes de référence dans l'onglet « Avis et termes de référence »." }, { status: 400 });
  }
  const [cabinet, references, cvs] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { nom: true, raisonSociale: true } }),
    prisma.referenceCabinet.findMany({ orderBy: { annee: "desc" }, take: 40 }),
    prisma.cvExpert.findMany({ orderBy: { anneesExperience: "desc" }, take: 20 }),
  ]);
  const pertinentes = [...references.filter((r: { typeMission: string }) => r.typeMission === ao.typeMission), ...references.filter((r: { typeMission: string }) => r.typeMission !== ao.typeMission)].slice(0, 15);
  const r = await redigerOffreTechnique({
    cabinet: cabinet?.raisonSociale || cabinet?.nom || "[À COMPLÉTER : nom du cabinet]",
    titre: ao.titre, acheteur: ao.acheteur, bailleur: ao.bailleur, termesReference: ao.termesReference, dureeJours: ao.dureeJours,
    references: pertinentes.map((x: { intitule: string; client: string; annee: number; bailleur: string | null; description: string | null }) => ({ intitule: x.intitule, client: x.client, annee: x.annee, bailleur: x.bailleur, description: x.description })),
    experts: cvs.map((c: { nom: string; titre: string; anneesExperience: number; competences: string[] }) => ({ nom: c.nom, titre: c.titre, anneesExperience: c.anneesExperience, competences: c.competences })),
  });
  if (!r.ok) return NextResponse.json({ error: r.message }, { status: 503 });
  await prisma.appelOffre.update({
    where: { id: ao.id },
    data: { offreTechnique: { sections: r.valeur.sections, aCompleter: r.valeur.aCompleter, redigeeLe: new Date().toISOString() }, statut: ["VEILLE", "ETUDE", "GO"].includes(ao.statut) ? "REDACTION" : ao.statut },
  });
  return NextResponse.json({ offreTechnique: r.valeur });
}
