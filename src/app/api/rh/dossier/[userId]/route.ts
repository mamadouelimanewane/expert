import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { alertesContrat } from "@/lib/rh/alertes";
import { soldeConges } from "@/lib/rh/conges";
import { avancementParcours, bilanFormation, documentsAExpiration, ecartsCompetences, type Parcours } from "@/lib/rh/dossier";
import { chargerParametres, dossierInterne, droitsSur } from "@/lib/rh/serveur";

const ID = /^[0-9a-f]{24}$/;

// GET : dossier complet d'un collaborateur (contrat, congés, documents, compétences, formations, évaluations, parcours).
export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { userId } = await params;
  if (!ID.test(userId)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = await chargerParametres(session.cabinetId);
  const d = await droitsSur(session, p, userId);
  if (!d.lecture) return NextResponse.json({ error: d.existe ? "Accès réservé à l'intéressé, à son encadrant et à la direction." : "Collaborateur introuvable." }, { status: d.existe ? 403 : 404 });
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getUTCFullYear();
  const cab = session.cabinetId ?? "";
  const [user, interne, documents, formations, evaluations, dossier, demandes] = await Promise.all([
    prisma.user.findFirst({ where: { id: userId, cabinetId: cab }, select: { id: true, firstName: true, lastName: true, email: true, role: true } }),
    dossierInterne(session.cabinetId, false),
    prisma.documentRH.findMany({ where: { cabinetId: cab, userId, ...(d.direction ? {} : { visibleCollaborateur: true }) }, orderBy: { createdAt: "desc" }, select: { id: true, categorie: true, titre: true, nomFichier: true, mimeType: true, taille: true, dateDocument: true, dateExpiration: true, visibleCollaborateur: true, createdAt: true } }),
    prisma.formationRH.findMany({ where: { cabinetId: cab, userId }, orderBy: [{ debut: "desc" }, { createdAt: "desc" }] }),
    prisma.evaluationRH.findMany({ where: { cabinetId: cab, userId, ...(d.gestion ? {} : { statut: { in: ["PARTAGEE", "ACCEPTEE"] } }) }, orderBy: { periodeFin: "desc" }, select: { id: true, libelle: true, periodeDebut: true, periodeFin: true, dateEntretien: true, noteGlobale: true, statut: true, evaluateurId: true } }),
    prisma.dossierCollaborateur.findFirst({ where: { cabinetId: cab, userId } }),
    prisma.demandeConge.findMany({ where: { cabinetId: cab, userId }, select: { id: true, userId: true, type: true, debut: true, fin: true, jours: true, statut: true } }),
  ]);
  const employe = interne ? await prisma.employee.findFirst({ where: { cabinetId: cab, clientId: interne.id, userId }, select: { id: true, position: true, niveau: true, typeContrat: true, dateEmbauche: true, dateFinContrat: true, finPeriodeEssai: true, dateSortie: true, baseSalary: true, stagiaireExpertise: true, maitreStageId: true, soldeCongesInitial: true } }) : null;
  const competences = (dossier?.competences ?? {}) as Record<string, number>;
  const cibles = (dossier?.cibles ?? {}) as Record<string, number>;
  const parcours = (dossier?.parcours ?? {}) as Partial<Parcours>;
  return NextResponse.json({
    droits: d, user, annee,
    employe: employe ? { ...employe, baseSalary: d.direction ? employe.baseSalary : undefined } : null,
    alertes: alertesContrat(employe),
    conges: soldeConges(p, { soldeCongesInitial: employe?.soldeCongesInitial ?? 0, dateEmbauche: employe?.dateEmbauche ?? null, dateSortie: employe?.dateSortie ?? null }, demandes),
    documents, expirations: documentsAExpiration(documents, p.alerteExpirationJours),
    formations, bilanFormation: bilanFormation(p, formations, annee),
    evaluations,
    competences, cibles, ecarts: ecartsCompetences(p, competences, cibles),
    parcours, avancement: { ARRIVEE: avancementParcours(p.checklistArrivee, parcours.ARRIVEE), DEPART: avancementParcours(p.checklistDepart, parcours.DEPART) },
    notes: d.gestion ? dossier?.notes ?? "" : undefined,
    referentiel: { competences: p.referentielCompetences, echelle: p.echelleCompetences, categoriesDocuments: p.categoriesDocuments, checklistArrivee: p.checklistArrivee, checklistDepart: p.checklistDepart, heuresFormationAnnuelles: p.heuresFormationAnnuelles },
  });
}

const niveaux = z.record(z.string().max(30), z.number().int().min(0).max(5));
const corps = z.object({
  competences: niveaux.optional(), cibles: niveaux.optional(),
  parcours: z.object({ etape: z.enum(["ARRIVEE", "DEPART"]), item: z.string().max(30), fait: z.boolean() }).optional(),
  notes: z.string().max(5000).optional(),
});

// PUT : niveaux de compétences, niveaux visés, cochage d'une étape de parcours, notes (direction ou encadrant).
export async function PUT(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { userId } = await params;
  if (!ID.test(userId)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = await chargerParametres(session.cabinetId);
  const d = await droitsSur(session, p, userId);
  if (!d.gestion) return NextResponse.json({ error: "Réservé à la direction et à l'encadrant." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const cab = session.cabinetId ?? "";
  const max = p.echelleCompetences.length - 1;
  const codes = new Set(p.referentielCompetences.map((c) => c.code));
  const nettoyer = (n?: Record<string, number>) => (n ? Object.fromEntries(Object.entries(n).filter(([k]) => codes.has(k)).map(([k, v]) => [k, Math.min(max, v)])) : undefined);
  const actuel = await prisma.dossierCollaborateur.findFirst({ where: { cabinetId: cab, userId } });
  const parcours = { ...((actuel?.parcours ?? {}) as Partial<Parcours>) };
  if (r.data.parcours) {
    const { etape, item, fait } = r.data.parcours;
    const liste = etape === "ARRIVEE" ? p.checklistArrivee : p.checklistDepart;
    if (!liste.some((i) => i.id === item)) return NextResponse.json({ error: "Étape inconnue." }, { status: 400 });
    const e = { ...(parcours[etape] ?? {}) };
    if (fait) e[item] = { le: new Date().toISOString(), par: session.id }; else delete e[item];
    parcours[etape] = e;
  }
  const data = { competences: nettoyer(r.data.competences) ?? actuel?.competences ?? {}, cibles: nettoyer(r.data.cibles) ?? actuel?.cibles ?? {}, parcours, notes: r.data.notes ?? actuel?.notes ?? null };
  const maj = actuel ? await prisma.dossierCollaborateur.update({ where: { id: actuel.id }, data }) : await prisma.dossierCollaborateur.create({ data: { cabinetId: cab, userId, ...data } });
  if (r.data.competences || r.data.cibles) await AuditService.log({ action: "UPDATE", entity: "DOSSIER_COLLABORATEUR", entityId: maj.id, oldValue: { competences: actuel?.competences, cibles: actuel?.cibles }, newValue: { competences: data.competences, cibles: data.cibles }, details: "Compétences du collaborateur mises à jour" });
  return NextResponse.json({ ok: true });
}
