import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { lignesVirement } from "@/lib/payroll/virements-serveur";
import { proposerRapprochements, type Mouvement } from "@/lib/payroll/rapprochement-paie";
import { moisSuivant } from "@/lib/payroll/periode";
import { contextePaieCompta, genererReglements } from "@/lib/compta/paie-compta-serveur";

// GET : suivi du règlement bulletin par bulletin, avec propositions de rapprochement (relevés bancaires et Mobile Money).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await lignesVirement(session.cabinetId, id);
  if (!d) return NextResponse.json({ error: "Période introuvable." }, { status: 404 });
  const mois = d.periode.mois;
  const debut = mois ? new Date(`${mois}-15T00:00:00Z`) : new Date(Date.now() - 60 * 86400000);
  const fin = mois ? new Date(`${moisSuivant(mois)}-20T00:00:00Z`) : new Date();
  const [banque, mobile] = await Promise.all([
    prisma.ligneReleveBancaire.findMany({ where: { cabinetId: session.cabinetId, clientId: d.client.id, sens: "OUT", date: { gte: debut, lte: fin } }, select: { id: true, date: true, libelle: true, montant: true }, take: 2000 }),
    prisma.mobileMoneyTransaction.findMany({ where: { cabinetId: session.cabinetId, clientId: d.client.id, type: "OUT", transactionDate: { gte: debut, lte: fin } }, select: { id: true, transactionDate: true, senderName: true, reference: true, amount: true }, take: 2000 }),
  ]);
  const mouvements: Mouvement[] = [...banque.map((b) => ({ id: b.id, source: "BANQUE" as const, date: b.date, libelle: b.libelle, montant: b.montant })), ...mobile.map((m) => ({ id: m.id, source: "MOBILE" as const, date: m.transactionDate, libelle: `${m.senderName ?? ""} ${m.reference}`, montant: m.amount }))];
  const aVerser = d.lignes.filter((l) => l.montant > 0 && l.paiementStatut !== "PAYE").map((l) => ({ payslipId: l.payslipId, nom: l.nom, montant: l.montant, mode: l.mode }));
  return NextResponse.json({ ...d, propositions: proposerRapprochements(aVerser, mouvements), fenetre: { debut, fin }, mouvementsAnalyses: mouvements.length });
}

const corps = z.object({
  payslipIds: z.array(z.string().regex(/^[0-9a-f]{24}$/)).min(1).max(1000),
  statut: z.enum(["PAYE", "REJETE", "A_PAYER"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reference: z.string().trim().max(100).optional(),
  motif: z.string().trim().max(300).optional(),
});

// PATCH : constat de règlement, de rejet (coordonnées erronées…) ou remise à payer, bulletin par bulletin.
// La période passe « payée » quand tous ses bulletins à verser sont réglés.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const periode = await prisma.payrollPeriod.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, clientId: true, periodName: true, status: true, paymentMode: true } });
  if (!periode) return NextResponse.json({ error: "Période introuvable." }, { status: 404 });
  const b = r.data;
  if (b.statut === "REJETE" && !b.motif) return NextResponse.json({ error: "Indiquez le motif du rejet." }, { status: 400 });
  const date = b.date ? new Date(`${b.date}T00:00:00Z`) : new Date();
  const n = await prisma.payslip.updateMany({ where: { id: { in: b.payslipIds }, periodId: id }, data: b.statut === "PAYE" ? { paiementStatut: "PAYE", paiementLe: date, paiementRef: b.reference ?? null, paiementMotif: null, status: "PAID" } : b.statut === "REJETE" ? { paiementStatut: "REJETE", paiementMotif: b.motif ?? null, paiementLe: null, status: "VALIDATED" } : { paiementStatut: "A_PAYER", paiementLe: null, paiementRef: null, paiementMotif: null, status: "VALIDATED" } });
  const restants = await prisma.payslip.findMany({ where: { periodId: id }, select: { paiementStatut: true, netAPayer: true, netSalary: true } });
  const toutPaye = restants.every((p) => p.paiementStatut === "PAYE" || Math.round(p.netAPayer ?? p.netSalary) <= 0);
  if (toutPaye && periode.status !== "PAID") await prisma.payrollPeriod.update({ where: { id }, data: { status: "PAID", paidAt: date, paymentMode: periode.paymentMode ?? "VIREMENT", paymentRef: b.reference ?? null } });
  if (!toutPaye && periode.status === "PAID") await prisma.payrollPeriod.update({ where: { id }, data: { status: "VALIDATED", paidAt: null } });
  await AuditService.log({ action: "UPDATE", entity: "PAYROLL_PERIOD", entityId: id, newValue: { bulletins: n.count, statut: b.statut, reference: b.reference, motif: b.motif }, details: `Paie ${periode.periodName} : ${n.count} bulletin(s) ${b.statut === "PAYE" ? "réglé(s)" : b.statut === "REJETE" ? "rejeté(s)" : "remis à payer"}` });
  let comptabilite: unknown = null;
  if (b.statut === "PAYE") {
    try { if ((await contextePaieCompta(periode.clientId)).cp.auto) comptabilite = await genererReglements(session, periode.clientId, id); } catch { comptabilite = { erreur: "Règlements non comptabilisés automatiquement." }; }
  }
  return NextResponse.json({ misAJour: n.count, periodePayee: toutPaye, comptabilite });
}
