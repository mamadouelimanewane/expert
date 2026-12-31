import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { pointsCSV, pointsInspection } from "@/lib/cac/dossier-inspection";

// GET ?annee=&format=csv : préparation au contrôle qualité de l'Ordre, à partir des données du cabinet.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const u = new URL(req.url);
  const annee = Number(u.searchParams.get("annee")) || new Date().getFullYear();
  const cabinetId = session.cabinetId!;
  const w = { cabinetId };
  const debut = new Date(Date.UTC(annee, 0, 1)), fin = new Date(Date.UTC(annee + 1, 0, 1));
  const [cabinet, users, certifs, decls, clients, lettres, mandats, dossiers, sq] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
    prismaSystem.user.findMany({ where: { ...w, isActive: true, role: { in: ["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"] } }, select: { id: true, firstName: true, lastName: true, email: true, role: true } }),
    prismaSystem.certificate.findMany({ where: { ...w, issueDate: { gte: debut, lt: fin } }, select: { userId: true, cpfHours: true } }),
    prismaSystem.declarationIndependance.findMany({ where: { ...w, annee, signeeLe: { not: null } }, select: { userId: true } }),
    prismaSystem.client.findMany({ where: { ...w, isActive: true }, select: { id: true, kycStatus: true } }),
    prismaSystem.engagementLetter.findMany({ where: { ...w, status: "SIGNEE" }, select: { clientId: true } }),
    prismaSystem.mandatCac.findMany({ where: { ...w, statut: "ACTIF" }, select: { id: true } }),
    prismaSystem.dossierCac.findMany({ where: { ...w, exercice: annee }, select: { mandatId: true, statut: true } }),
    prismaSystem.systemeQualite.findFirst({ where: { ...w, annee }, select: { composantes: true, evaluation: true } }),
  ]);
  const heures: Record<string, number> = {};
  for (const c of certifs) heures[c.userId] = (heures[c.userId] ?? 0) + (c.cpfHours ?? 0);
  const idsMandats = new Set(mandats.map((m) => m.id));
  const composantes = sq?.composantes && typeof sq.composantes === "object" ? Object.values(sq.composantes as Record<string, unknown>).filter((v) => v && (typeof v !== "object" || Object.keys(v as object).length)).length : 0;
  const avecLettre = new Set(lettres.map((l) => l.clientId).filter(Boolean));
  const points = pointsInspection({
    annee,
    collaborateurs: users.map((x) => ({ id: x.id, nom: `${x.firstName ?? ""} ${x.lastName ?? ""}`.trim() || x.email, role: x.role })),
    heuresFormation: heures,
    declarationsSignees: new Set(decls.map((d) => d.userId)),
    clientsActifs: clients.length,
    clientsSansKyc: clients.filter((c) => c.kycStatus !== "valid").length,
    lettresSignees: lettres.length,
    clientsAvecLettre: clients.filter((c) => avecLettre.has(c.id)).length,
    mandats: mandats.length,
    mandatsAvecDossier: new Set(dossiers.filter((d) => d.mandatId && idsMandats.has(d.mandatId)).map((d) => d.mandatId)).size,
    dossiersCacClos: dossiers.filter((d) => d.statut === "TERMINE").length,
    isqmEvaluation: Boolean(sq?.evaluation && Object.keys(sq.evaluation as object).length),
    isqmComposantes: Math.min(8, composantes),
  });
  const nom = cabinet?.raisonSociale || cabinet?.nom || "Cabinet";
  if (u.searchParams.get("format") === "csv") {
    return new NextResponse(pointsCSV(annee, nom, points), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="preparation-controle-qualite-${annee}.csv"` } });
  }
  return NextResponse.json({ annee, cabinet: nom, points });
}
