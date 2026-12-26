import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { alertesContrat } from "@/lib/rh/alertes";
import { soldeConges } from "@/lib/rh/conges";
import { chargerParametres, dossierInterne, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

const id = z.string().regex(/^[0-9a-f]{24}$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();

// GET : personnel du cabinet avec contrat, solde de congés et alertes. Salaires et coûts : direction seulement.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const direction = estDirection(session, p);
  const [users, dossier] = await Promise.all([personnelDuCabinet(session.cabinetId), dossierInterne(session.cabinetId, false)]);
  const visibles = direction ? users : users.filter((u) => u.id === session.id);
  const employes = dossier ? await prisma.employee.findMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id }, select: { id: true, userId: true, firstName: true, lastName: true, position: true, baseSalary: true, typeContrat: true, dateEmbauche: true, dateFinContrat: true, finPeriodeEssai: true, dateSortie: true, niveau: true, stagiaireExpertise: true, maitreStageId: true, soldeCongesInitial: true, isCadre: true, phone: true, email: true } }) : [];
  const demandes = await prisma.demandeConge.findMany({ where: { cabinetId: session.cabinetId, userId: { in: visibles.map((u) => u.id) } }, select: { id: true, userId: true, type: true, debut: true, fin: true, jours: true, statut: true } });
  const personnel = visibles.map((u) => {
    const e = employes.find((x) => x.userId === u.id) ?? null;
    const solde = soldeConges(p, { soldeCongesInitial: e?.soldeCongesInitial ?? 0, dateEmbauche: e?.dateEmbauche ?? null, dateSortie: e?.dateSortie ?? null }, demandes.filter((d) => d.userId === u.id));
    const fiche = e ? { ...e, baseSalary: direction ? e.baseSalary : undefined } : null;
    return { ...u, costRate: direction ? u.costRate : undefined, associe: p.associes.includes(u.id), employe: fiche, conges: solde, alertes: alertesContrat(e) };
  });
  const nonRattaches = direction ? employes.filter((e) => !e.userId).map((e) => ({ id: e.id, nom: `${e.firstName} ${e.lastName}`, position: e.position })) : [];
  return NextResponse.json({ direction, dossier, personnel, nonRattaches });
}

const fiche = z.object({
  firstName: z.string().trim().min(1).max(80).optional(), lastName: z.string().trim().min(1).max(80).optional(),
  position: z.string().trim().max(120).nullable().optional(), baseSalary: z.number().min(0).max(1e10).optional(),
  isCadre: z.boolean().optional(), phone: z.string().max(40).nullable().optional(), email: z.string().max(160).nullable().optional(),
  typeContrat: z.enum(["CDI", "CDD", "STAGE", "APPRENTISSAGE", "PRESTATAIRE"]).nullable().optional(),
  dateEmbauche: date, dateFinContrat: date, finPeriodeEssai: date, dateSortie: date,
  niveau: z.string().trim().max(60).nullable().optional(), stagiaireExpertise: z.boolean().optional(), maitreStageId: id.nullable().optional(),
  soldeCongesInitial: z.number().min(-100).max(500).optional(),
});
const corps = z.object({ userId: id, employeeId: id.optional(), fiche: fiche.default({}) });
const enDate = (s: string | null | undefined) => (s === undefined ? undefined : s === null ? null : new Date(`${s}T00:00:00Z`));

// POST : rattache un collaborateur à une fiche salarié du dossier interne (existante ou nouvelle) et met à jour son contrat.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const { userId, employeeId, fiche: f } = r.data;
  const user = await prisma.user.findFirst({ where: { id: userId, cabinetId: session.cabinetId }, select: { id: true, firstName: true, lastName: true, email: true } });
  if (!user) return NextResponse.json({ error: "Collaborateur introuvable." }, { status: 404 });
  const dossier = await dossierInterne(session.cabinetId, true);
  if (!dossier) return NextResponse.json({ error: "Dossier interne indisponible." }, { status: 500 });
  if (f.maitreStageId && !(await prisma.user.findFirst({ where: { id: f.maitreStageId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Maître de stage inconnu." }, { status: 400 });
  const data = { ...f, dateEmbauche: enDate(f.dateEmbauche), dateFinContrat: enDate(f.dateFinContrat), finPeriodeEssai: enDate(f.finPeriodeEssai), dateSortie: enDate(f.dateSortie) };
  let cible = employeeId ? await prisma.employee.findFirst({ where: { id: employeeId, cabinetId: session.cabinetId, clientId: dossier.id } }) : await prisma.employee.findFirst({ where: { cabinetId: session.cabinetId, clientId: dossier.id, userId } });
  if (employeeId && !cible) return NextResponse.json({ error: "Fiche salarié introuvable dans le dossier interne." }, { status: 404 });
  if (cible?.userId && cible.userId !== userId) return NextResponse.json({ error: "Cette fiche est déjà rattachée à un autre collaborateur." }, { status: 409 });
  const avant = cible;
  if (cible) {
    await prisma.employee.updateMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id, userId, id: { not: cible.id } }, data: { userId: null } });
    cible = await prisma.employee.update({ where: { id: cible.id }, data: { ...data, userId } });
  } else {
    const prenom = user.firstName || user.email, reste = [user.lastName];
    cible = await prisma.employee.create({ data: { cabinetId: session.cabinetId, clientId: dossier.id, userId, firstName: f.firstName ?? prenom, lastName: f.lastName ?? (reste.join(" ") || "-"), baseSalary: f.baseSalary ?? 0, email: f.email ?? user.email, ...Object.fromEntries(Object.entries(data).filter(([k]) => !["firstName", "lastName", "baseSalary", "email"].includes(k))) } });
  }
  await AuditService.log({ action: avant ? "UPDATE" : "CREATE", entity: "EMPLOYEE", entityId: cible.id, oldValue: avant ?? undefined, newValue: cible, details: `Fiche du personnel du cabinet (${[user.firstName, user.lastName].join(" ")})` });
  return NextResponse.json({ employe: { id: cible.id } });
}
