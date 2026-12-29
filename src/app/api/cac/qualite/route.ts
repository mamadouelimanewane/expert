import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerSection, type Sections } from "@/lib/cac/dossier-config";
import { COMPOSANTES, evaluerSystemeQualite, SOURCES_QUALITE, type EtatQualite } from "@/lib/cac/qualite";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";

const etatDe = (q: { composantes: unknown; surveillance: unknown; deficiences: unknown; evaluation: unknown } | null): EtatQualite => ({
  composantes: (q?.composantes as EtatQualite["composantes"]) ?? {},
  surveillance: (q?.surveillance as EtatQualite["surveillance"]) ?? [],
  deficiences: (q?.deficiences as EtatQualite["deficiences"]) ?? [],
  evaluation: (q?.evaluation as EtatQualite["evaluation"]) ?? {},
});

// GET : système de gestion de la qualité de l'année, son évaluation et l'état des revues de qualité des missions.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getFullYear();
  const [q, dossiers] = await Promise.all([
    prisma.systemeQualite.findFirst({ where: { cabinetId: session.cabinetId, annee } }),
    prisma.dossierCac.findMany({ where: { cabinetId: session.cabinetId, exercice: { gte: annee - 2 } }, select: { id: true, clientId: true, exercice: true, sections: true }, take: 1000 }),
  ]);
  const etat = etatDe(q);
  const noms = await nomsClients(session.cabinetId, dossiers.map((d) => d.clientId));
  const revues = dossiers.map((d) => {
    const v = ((d.sections as Sections | null) ?? {}).REVUE_QUALITE;
    return { dossierId: d.id, client: noms.get(d.clientId) ?? "Client", exercice: d.exercice, requise: v?.champs?.requise ?? "", reviseur: v?.champs?.reviseur ?? "", finRevue: v?.champs?.finRevue ?? "", bloquants: evaluerSection("REVUE_QUALITE", v).filter((c) => c.gravite === "BLOQUANT").length };
  }).filter((r) => r.requise && r.requise !== "NON");
  return NextResponse.json({ annee, etat, composantes: COMPOSANTES, evaluation: evaluerSystemeQualite(etat, new Date()), revues, sources: SOURCES_QUALITE, peutModifier: session.role === "ADMIN" || session.role === "EXPERT" });
}

const t = (m = 2000) => z.string().max(m);
const risque = z.object({ id: t(60), risque: t(), gravite: z.enum(["FAIBLE", "MOYEN", "ELEVE"]), reponse: t(), responsable: t(160), etat: z.enum(["A_METTRE_EN_PLACE", "EN_PLACE", "A_REVOIR"]) });
const corps = z.object({
  annee: z.number().int().min(2000).max(2100),
  composantes: z.record(z.string().max(40), z.object({ responsable: t(160).optional(), risques: z.array(risque).max(100).optional() })).optional(),
  surveillance: z.array(z.object({ id: t(60), type: z.enum(["INSPECTION_MISSION", "REVUE_CONTINUE", "INSPECTION_EXTERNE"]), objet: t(), date: t(10), constat: t() })).max(200).optional(),
  deficiences: z.array(z.object({ id: t(60), composante: t(40), constat: t(), causeRacine: t(), gravite: z.enum(["DEFICIENCE", "GRAVE", "GRAVE_GENERALISEE"]), mesure: t(), echeance: t(10), statut: z.enum(["OUVERTE", "EN_COURS", "CORRIGEE"]) })).max(200).optional(),
  evaluation: z.object({ conclusion: t(40).optional(), date: t(10).optional(), evaluateur: t(160).optional(), commentaire: t(4000).optional() }).optional(),
});

// PUT : mise à jour d'une partie du système (expert ou administrateur).
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const { annee, ...maj } = p.data;
  const q = await prisma.systemeQualite.findFirst({ where: { cabinetId: session.cabinetId, annee }, select: { id: true } });
  const data = { ...maj, majParId: session.id } as Record<string, unknown>;
  if (q) await prisma.systemeQualite.updateMany({ where: { id: q.id, cabinetId: session.cabinetId }, data });
  else await prisma.systemeQualite.create({ data: { cabinetId: session.cabinetId, annee, composantes: {}, surveillance: [], deficiences: [], evaluation: {}, ...data } });
  const n = await prisma.systemeQualite.findFirst({ where: { cabinetId: session.cabinetId, annee } });
  return NextResponse.json({ evaluation: evaluerSystemeQualite(etatDe(n), new Date()) });
}
