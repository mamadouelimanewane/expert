import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerDossier, indicateursContinuite, massesDepuisSoldes, normesRevisees, postesAnalytiques, SECTIONS, sectionParCle, texteLettreAffirmation, texteLettreRecommandations, type CleSection, type Sections } from "@/lib/cac/dossier-config";
import { calendrierExercice } from "@/lib/cac/obligations-legales";
import { erreurZod, soldesExercice } from "@/lib/cac/serveur";
import { nomClient, OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };

async function charger(id: string, cabinetId: string | null) {
  return prisma.dossierCac.findFirst({ where: { id, cabinetId } });
}

// GET : dossier, évaluation, propositions tirées de la balance, calendrier légal et lettres générées.
export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await charger(id, session.cabinetId);
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const [client, mandat, cabinet, soldesN, soldesN1] = await Promise.all([
    prisma.client.findFirst({ where: { id: d.clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true, formeJuridique: true } }),
    d.mandatId ? prisma.mandatCac.findFirst({ where: { id: d.mandatId, cabinetId: session.cabinetId }, select: { moisCloture: true, jourCloture: true } }) : prisma.mandatCac.findFirst({ where: { clientId: d.clientId, cabinetId: session.cabinetId }, select: { moisCloture: true, jourCloture: true } }),
    session.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    soldesExercice(d.clientId, d.exercice),
    soldesExercice(d.clientId, d.exercice - 1),
  ]);
  const sections = (d.sections as Sections | null) ?? {};
  const mois = mandat?.moisCloture ?? 12, jour = mandat?.jourCloture ?? 31;
  const cloture = new Date(Date.UTC(d.exercice, mois - 1, Math.min(jour, new Date(Date.UTC(d.exercice, mois, 0)).getUTCDate())));
  const debut = new Date(cloture.getTime() + 86_400_000); debut.setUTCFullYear(debut.getUTCFullYear() - 1);
  const entite = client ? nomClient(client) : "Entité";
  const nomCabinet = cabinet?.raisonSociale || cabinet?.nom || "Le commissaire aux comptes";
  const aff = sections.AFFIRMATION;
  const declarations = (sectionParCle("AFFIRMATION")?.groupes ?? []).flatMap((g) => g.points).filter((p) => aff?.etats?.[p.cle]?.etat !== "NON_RETENUE").map((p) => p.libelle);
  return NextResponse.json({
    dossier: d, client: entite, forme: client?.formeJuridique ?? null,
    evaluation: evaluerDossier(sections),
    normesRevisees: normesRevisees(debut), debutExercice: debut.toISOString().slice(0, 10),
    calendrier: calendrierExercice(cloture),
    propositions: {
      balance: soldesN.length > 0,
      indicateursContinuite: soldesN.length ? indicateursContinuite(massesDepuisSoldes(soldesN)) : [],
      postesAnalytiques: soldesN.length ? postesAnalytiques(soldesN, soldesN1) : [],
    },
    lettres: {
      affirmation: texteLettreAffirmation({ entite, cabinet: nomCabinet, exercice: d.exercice, declarations, signataires: aff?.champs?.signataires ?? "", date: aff?.champs?.dateLettre ? new Date(`${aff.champs.dateLettre}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "" }),
      recommandations: texteLettreRecommandations({ entite, cabinet: nomCabinet, exercice: d.exercice, lignes: sections.RECOMMANDATIONS?.lignes ?? [] }),
    },
  });
}

const txt = z.string().max(4000);
const valeur = z.object({
  etats: z.record(z.string().max(60), z.object({ etat: z.string().max(40), note: txt.optional() })).optional(),
  lignes: z.array(z.record(z.string().max(60), txt)).max(300).optional(),
  secondaires: z.record(z.string().max(40), z.array(z.record(z.string().max(60), txt)).max(300)).optional(),
  champs: z.record(z.string().max(60), txt).optional(),
});
const corps = z.object({ section: z.enum(SECTIONS.map((s) => s.cle) as [CleSection, ...CleSection[]]).optional(), valeur: valeur.optional(), statut: z.enum(["EN_COURS", "REVUE", "TERMINE"]).optional() });

// PUT : remplace la valeur d'une section, ou change le statut du dossier.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const d = await charger(id, session.cabinetId);
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const sections = { ...((d.sections as Sections | null) ?? {}) };
  if (p.data.section && p.data.valeur) sections[p.data.section] = p.data.valeur;
  if (p.data.statut === "TERMINE") {
    if (session.role !== "ADMIN" && session.role !== "EXPERT") return NextResponse.json({ error: "Seul un expert peut clore le dossier." }, { status: 403 });
    const e = evaluerDossier(sections);
    if (e.bloquants) return NextResponse.json({ error: `${e.bloquants} point(s) bloquant(s) restent à lever avant de clore le dossier.` }, { status: 409 });
  }
  await prisma.dossierCac.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { sections: sections as object, ...(p.data.statut ? { statut: p.data.statut } : {}) } });
  return NextResponse.json({ evaluation: evaluerDossier(sections) });
}
