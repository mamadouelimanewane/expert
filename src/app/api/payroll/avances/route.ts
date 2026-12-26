import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { echeancier, soldeAvance, type Echeance } from "@/lib/payroll/retenues";
import { contextePaieCompta, genererAvance } from "@/lib/compta/paie-compta-serveur";

const ID = z.string().regex(/^[0-9a-f]{24}$/);

// GET : acomptes, avances, prêts et retenues diverses des salariés d'un dossier.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId") ?? "";
  if (!ID.safeParse(clientId).success) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, country: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const [employes, avances, retenues] = await Promise.all([
    prisma.employee.findMany({ where: { cabinetId: session.cabinetId, clientId }, select: { id: true, firstName: true, lastName: true, baseSalary: true, dateSortie: true }, orderBy: { lastName: "asc" } }),
    prisma.avanceSalaire.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { dateOctroi: "desc" } }),
    prisma.retenueSalaire.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { createdAt: "desc" } }),
  ]);
  return NextResponse.json({ client, employes, avances: avances.map((a) => ({ ...a, solde: soldeAvance(a.echeancier as Echeance[]) })), retenues });
}

const corps = z.object({
  clientId: ID, employeeId: ID,
  type: z.enum(["ACOMPTE", "AVANCE", "PRET"]),
  libelle: z.string().trim().max(120).optional(),
  dateOctroi: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  montant: z.number().positive().max(1e11),
  nombreEcheances: z.number().int().min(1).max(120),
  premierMois: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  modeVersement: z.string().max(40).optional(),
  notes: z.string().max(1000).optional(),
});

// POST : nouvel acompte (une retenue), avance ou prêt (échéancier mensuel).
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const b = r.data;
  const e = await prisma.employee.findFirst({ where: { id: b.employeeId, clientId: b.clientId, cabinetId: session.cabinetId }, select: { firstName: true, lastName: true } });
  if (!e) return NextResponse.json({ error: "Salarié introuvable dans ce dossier." }, { status: 404 });
  const n = b.type === "ACOMPTE" ? 1 : b.nombreEcheances;
  const libelle = b.libelle || ({ ACOMPTE: "Acompte sur salaire", AVANCE: "Avance sur salaire", PRET: "Prêt au salarié" } as const)[b.type];
  const a = await prisma.avanceSalaire.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, employeeId: b.employeeId, type: b.type, libelle, dateOctroi: new Date(`${b.dateOctroi}T00:00:00Z`), montant: Math.round(b.montant), echeancier: echeancier(Math.round(b.montant), n, b.premierMois), modeVersement: b.modeVersement ?? null, notes: b.notes ?? null, creeParId: session.id } });
  await AuditService.log({ action: "CREATE", entity: "AVANCE_SALAIRE", entityId: a.id, newValue: { type: b.type, montant: b.montant, echeances: n, salarie: `${e.firstName} ${e.lastName}` }, details: `${libelle} accordé(e) à ${e.firstName} ${e.lastName}` });
  let comptabilite: unknown = null;
  try { if ((await contextePaieCompta(b.clientId)).cp.auto) comptabilite = await genererAvance(session, a.id, b.dateOctroi); } catch { comptabilite = { erreur: "Versement non comptabilisé automatiquement." }; }
  return NextResponse.json({ avance: a, comptabilite }, { status: 201 });
}
