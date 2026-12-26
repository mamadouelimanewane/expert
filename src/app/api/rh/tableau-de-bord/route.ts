import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { alertesContrat } from "@/lib/rh/alertes";
import { joursDecomptes } from "@/lib/rh/conges";
import { bilanFormation, documentsAExpiration, indicateursEffectif } from "@/lib/rh/dossier";
import { chargerParametres, dossierInterne, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : indicateurs RH de l'année (direction) : effectif, rotation, ancienneté, absentéisme, masse salariale, formation, entretiens, échéances.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getUTCFullYear();
  const debut = new Date(Date.UTC(annee, 0, 1)), fin = new Date(Date.UTC(annee, 11, 31, 23, 59));
  const cab = session.cabinetId ?? "";
  const [users, interne] = await Promise.all([personnelDuCabinet(session.cabinetId), dossierInterne(session.cabinetId, false)]);
  const noms = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));
  const employes = interne ? await prisma.employee.findMany({ where: { cabinetId: cab, clientId: interne.id }, select: { id: true, userId: true, firstName: true, lastName: true, typeContrat: true, dateEmbauche: true, dateFinContrat: true, finPeriodeEssai: true, dateSortie: true, stagiaireExpertise: true } }) : [];
  const [absences, bulletins, formations, evaluations, documents] = await Promise.all([
    prisma.demandeConge.findMany({ where: { cabinetId: cab, statut: "VALIDEE", debut: { lte: fin }, fin: { gte: debut } }, select: { type: true, jours: true, debut: true, fin: true } }),
    interne ? prisma.payslip.findMany({ where: { cabinetId: cab, period: { clientId: interne.id }, createdAt: { gte: debut, lte: new Date(fin.getTime() + 20 * 86400000) } }, select: { grossSalary: true, employerSocials: true, netSalary: true } }) : Promise.resolve([]),
    prisma.formationRH.findMany({ where: { cabinetId: cab, OR: [{ debut: { gte: debut, lte: fin } }, { fin: { gte: debut, lte: fin } }] }, select: { userId: true, statut: true, heures: true, cout: true, debut: true, fin: true } }),
    prisma.evaluationRH.findMany({ where: { cabinetId: cab, periodeFin: { gte: debut, lte: new Date(fin.getTime() + 120 * 86400000) } }, select: { userId: true, statut: true, noteGlobale: true } }),
    prisma.documentRH.findMany({ where: { cabinetId: cab, dateExpiration: { not: null } }, select: { userId: true, titre: true, dateExpiration: true } }),
  ]);
  const typesHorsConges = new Set(p.typesAbsence.filter((t) => !t.decompteConges).map((t) => t.code));
  const joursAbsence = absences.filter((a) => typesHorsConges.has(a.type)).reduce((s, a) => s + a.jours, 0);
  const joursAn = joursDecomptes(`${annee}-01-01`, `${annee}-12-31`, p);
  const contrats: Record<string, number> = {};
  for (const e of employes.filter((e) => !e.dateSortie || e.dateSortie > new Date())) contrats[e.typeContrat ?? "Non renseigné"] = (contrats[e.typeContrat ?? "Non renseigné"] ?? 0) + 1;
  const evalues = new Set(evaluations.filter((e) => e.statut !== "BROUILLON").map((e) => e.userId));
  const actifsUsers = employes.filter((e) => e.userId && (!e.dateSortie || e.dateSortie > new Date())).map((e) => e.userId as string);
  const notes = evaluations.filter((e) => e.noteGlobale != null && e.statut !== "BROUILLON").map((e) => e.noteGlobale as number);
  const echeances = employes.flatMap((e) => alertesContrat(e).filter((a) => a.niveau !== "info").map((a) => ({ nom: `${e.firstName} ${e.lastName}`, ...a })));
  const docs = documents.flatMap((d) => documentsAExpiration([d], p.alerteExpirationJours).map((x) => ({ nom: noms[d.userId] ?? "", ...x })));
  return NextResponse.json({
    annee, dossierInterne: !!interne,
    effectif: indicateursEffectif(employes, joursAbsence, joursAn, annee),
    contrats, stagiairesExpertise: employes.filter((e) => e.stagiaireExpertise && (!e.dateSortie || e.dateSortie > new Date())).length,
    masseSalariale: { brut: bulletins.reduce((s, b) => s + b.grossSalary, 0), charges: bulletins.reduce((s, b) => s + b.employerSocials, 0), net: bulletins.reduce((s, b) => s + b.netSalary, 0), bulletins: bulletins.length },
    absences: { joursAbsence, joursConges: absences.filter((a) => !typesHorsConges.has(a.type)).reduce((s, a) => s + a.jours, 0) },
    formation: bilanFormation(p, formations, annee), formationParPersonne: users.map((u) => ({ nom: noms[u.id], ...bilanFormation(p, formations.filter((f) => f.userId === u.id), annee) })).filter((x) => x.heures || x.prevues),
    evaluations: { realisees: evalues.size, aFaire: actifsUsers.filter((u) => !evalues.has(u)).map((u) => noms[u] ?? u), noteMoyenne: notes.length ? Math.round((notes.reduce((s, n) => s + n, 0) / notes.length) * 100) / 100 : null, noteMax: p.noteMaxEvaluation },
    echeances, documents: docs,
  });
}
