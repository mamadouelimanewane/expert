import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { OBJECT_ID } from "@/lib/compta/ids";
import { COMPTES_PAIE_DEFAUT, LIBELLES_COMPTES_PAIE, LIBELLES_POSTES, ecritureSalaires, lireParametresPaie, type BulletinPaie, type PosteSocial } from "@/lib/compta/paie-compta";
import { contextePaieCompta, finDeMois, genererAvance, genererReglements, genererReversement, genererSalaires } from "@/lib/compta/paie-compta-serveur";

const ID = OBJECT_ID;

// GET : état de la liaison paie → comptabilité d'un dossier, période par période.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId") ?? "";
  if (!OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, country: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const { comptes, cp } = await contextePaieCompta(clientId);
  const periodes = await prisma.payrollPeriod.findMany({
    where: { clientId, status: { in: ["VALIDATED", "PAID"] } }, orderBy: { createdAt: "desc" }, take: 24,
    select: { id: true, periodName: true, mois: true, status: true, payslips: { select: { id: true, employeeId: true, country: true, grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true, detail: true, retenues: true, netAPayer: true, paiementStatut: true, reglementEcritureId: true, employee: { select: { firstName: true, lastName: true } } } } },
  });
  const cles = periodes.flatMap((p) => [`PAIE:${p.id}`, `PAIE_PAIEMENT:${p.id}`, ...(["RETRAITE", "SECURITE_SOCIALE", "AUTRES_ORGANISMES", "TAXES_SALAIRES", "IMPOTS"] as const).map((x) => `REVERS:${p.id}:${x}`)]);
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, OR: [{ sourceModule: { in: cles } }, { sourceModule: { startsWith: "PAIE_REGL:" } }] }, select: { id: true, sourceModule: true, statut: true, date: true } });
  const par = new Map(ecritures.map((e) => [e.sourceModule, e]));
  const avances = await prisma.avanceSalaire.findMany({ where: { clientId, cabinetId: session.cabinetId, statut: { not: "ANNULE" } }, orderBy: { dateOctroi: "desc" }, take: 200, select: { id: true, employeeId: true, libelle: true, montant: true, dateOctroi: true, modeVersement: true, ecritureId: true } });
  const noms = Object.fromEntries((await prisma.employee.findMany({ where: { clientId, cabinetId: session.cabinetId }, select: { id: true, firstName: true, lastName: true } })).map((e) => [e.id, `${e.firstName} ${e.lastName}`]));
  const liste = periodes.map((p) => {
    const bulletins: BulletinPaie[] = p.payslips.map((b) => ({ id: b.id, employeeId: b.employeeId, nom: `${b.employee.firstName} ${b.employee.lastName}`, country: b.country, grossSalary: b.grossSalary, netSalary: b.netSalary, taxes: b.taxes, employeeSocials: b.employeeSocials, employerSocials: b.employerSocials, detail: b.detail as Record<string, number> | null, retenues: b.retenues, netAPayer: b.netAPayer }));
    const e = ecritureSalaires(bulletins, p.periodName, comptes, cp);
    const salaires = par.get(`PAIE:${p.id}`) ?? null;
    const reglementsPasses = new Set(p.payslips.map((b) => b.reglementEcritureId).filter(Boolean)).size;
    const aComptabiliser = p.payslips.filter((b) => b.paiementStatut === "PAYE" && !b.reglementEcritureId).length;
    const postes = [...(Object.entries(e.postes) as [PosteSocial, { libelle: string; montant: number }][]).filter(([, x]) => x.montant > 0).map(([k, x]) => ({ poste: k, libelle: x.libelle, montant: x.montant })), ...(e.totaux.impots ? [{ poste: "IMPOTS" as const, libelle: LIBELLES_POSTES.IMPOTS, montant: e.totaux.impots }] : [])];
    return {
      id: p.id, periodName: p.periodName, mois: p.mois, statut: p.status, bulletins: p.payslips.length, dateParDefaut: finDeMois(p.mois).toISOString().slice(0, 10),
      totaux: e.totaux, lignes: salaires ? [] : e.lignes, avertissements: e.avertissements,
      salaires, paiementGlobal: par.get(`PAIE_PAIEMENT:${p.id}`) ?? null,
      reglements: { passes: reglementsPasses, aComptabiliser, regles: p.payslips.filter((b) => b.paiementStatut === "PAYE").length },
      reversements: postes.map((x) => ({ ...x, ecriture: par.get(`REVERS:${p.id}:${x.poste}`) ?? null })),
    };
  });
  return NextResponse.json({ client, comptes: { salaires: comptes.salaires, chargesSociales: comptes.chargesSociales, personnel: comptes.personnel, organismesSociaux: comptes.organismesSociaux, impotsSalaires: comptes.impotsSalaires, banque: comptes.banque, caisse: comptes.caisse }, parametres: cp, libellesComptes: LIBELLES_COMPTES_PAIE, defauts: COMPTES_PAIE_DEFAUT, periodes: liste, avances: avances.map((a) => ({ ...a, nom: noms[a.employeeId] ?? "" })) });
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const compte = z.string().regex(/^5\d{2,10}$/).optional();
const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("salaires"), clientId: z.string().regex(ID), periodId: z.string().regex(ID), date: date.optional() }),
  z.object({ action: z.literal("reglements"), clientId: z.string().regex(ID), periodId: z.string().regex(ID) }),
  z.object({ action: z.literal("avance"), clientId: z.string().regex(ID), avanceId: z.string().regex(ID), date, compte }),
  z.object({ action: z.literal("reversement"), clientId: z.string().regex(ID), periodId: z.string().regex(ID), poste: z.enum(["RETRAITE", "SECURITE_SOCIALE", "AUTRES_ORGANISMES", "TAXES_SALAIRES", "IMPOTS"]), libelle: z.string().trim().min(1).max(120), montant: z.number().positive().max(1e12), date, compte }),
  z.object({ action: z.literal("parametres"), clientId: z.string().regex(ID), detail: z.boolean(), parSalarie: z.boolean(), auto: z.boolean(), comptes: z.record(z.string(), z.string().regex(/^[1-9]\d{1,11}$/)) }),
]);

// POST : passe une écriture (brouillon) ou enregistre les réglages de la liaison.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: r.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = r.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const rep = (x: { erreur?: string; statut?: number } & Record<string, unknown>) => (x.erreur ? NextResponse.json({ error: x.erreur }, { status: x.statut ?? 400 }) : NextResponse.json(x, { status: 201 }));
  if (b.action === "salaires") return rep(await genererSalaires(session, b.clientId, b.periodId, b.date));
  if (b.action === "reglements") return rep(await genererReglements(session, b.clientId, b.periodId));
  if (b.action === "avance") return rep(await genererAvance(session, b.avanceId, b.date, b.compte));
  if (b.action === "reversement") return rep(await genererReversement(session, b.clientId, b.periodId, b.poste, b.libelle, b.montant, b.date, b.compte));
  const p = lireParametresPaie({ detail: b.detail, parSalarie: b.parSalarie, auto: b.auto, comptes: b.comptes });
  const avant = await prisma.parametresCompta.findFirst({ where: { clientId: b.clientId }, select: { id: true, paie: true } });
  if (avant) await prisma.parametresCompta.update({ where: { id: avant.id }, data: { paie: p } });
  else await prisma.parametresCompta.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, paie: p } });
  await AuditService.log({ action: "UPDATE", entity: "PARAMETRES_COMPTA", entityId: b.clientId, oldValue: { paie: avant?.paie }, newValue: { paie: p }, details: "Liaison paie → comptabilité paramétrée" });
  return NextResponse.json({ parametres: p });
}
