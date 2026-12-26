// Lignes de virement d'une période : bulletins, coordonnées de règlement, contrôles.
import prisma from "@/lib/prisma";
import { MODES_PAIEMENT } from "./declarations";
import { controlerCoordonnees } from "./virements";

export async function lignesVirement(cabinetId: string | null, periodId: string) {
  const periode = await prisma.payrollPeriod.findFirst({
    where: { id: periodId, cabinetId: cabinetId ?? "" },
    include: {
      client: { select: { id: true, companyName: true, firstName: true, lastName: true, country: true, address: true, city: true, paieCompteDebit: true } },
      payslips: { include: { employee: { select: { id: true, firstName: true, lastName: true, modePaiement: true, banque: true, iban: true, numeroMobileMoney: true } } }, orderBy: { employee: { lastName: "asc" } } },
    },
  });
  if (!periode) return null;
  const lignes = periode.payslips.map((p) => {
    const e = p.employee;
    const montant = Math.round(p.netAPayer ?? p.netSalary);
    return {
      payslipId: p.id, employeeId: e.id, nom: `${e.firstName} ${e.lastName}`.trim(),
      mode: e.modePaiement ?? null, modeLibelle: e.modePaiement ? MODES_PAIEMENT[e.modePaiement] ?? e.modePaiement : "À préciser",
      banque: e.banque ?? "", rib: e.iban ?? "", mobile: e.numeroMobileMoney ?? "",
      montant, controle: montant > 0 ? controlerCoordonnees(e.modePaiement, e.iban, e.numeroMobileMoney) : { ok: true, format: null, message: "Rien à verser (net à payer nul)." },
      paiementStatut: p.paiementStatut, paiementLe: p.paiementLe, paiementRef: p.paiementRef, paiementMotif: p.paiementMotif,
    };
  });
  const nomClient = periode.client.companyName || `${periode.client.firstName ?? ""} ${periode.client.lastName ?? ""}`.trim();
  const groupes: Record<string, { libelle: string; nombre: number; total: number }> = {};
  for (const l of lignes.filter((x) => x.montant > 0)) {
    const cle = l.mode === "VIREMENT" ? `VIREMENT:${l.banque || "Banque non précisée"}` : l.mode ?? "A_PRECISER";
    const lib = l.mode === "VIREMENT" ? `Virement — ${l.banque || "banque non précisée"}` : l.modeLibelle;
    groupes[cle] = { libelle: lib, nombre: (groupes[cle]?.nombre ?? 0) + 1, total: (groupes[cle]?.total ?? 0) + l.montant };
  }
  return { periode: { id: periode.id, periodName: periode.periodName, mois: periode.mois, status: periode.status }, client: { ...periode.client, nom: nomClient }, lignes, groupes, total: lignes.reduce((s, l) => s + l.montant, 0) };
}
