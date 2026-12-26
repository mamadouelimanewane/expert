// Chargement et imputation des acomptes, avances, prêts et retenues diverses lors de la validation d'une paie.
import prisma from "@/lib/prisma";
import { desimputer, imputerSurEcheancier, retenuesDuMois, soldeAvance, type Avance, type Echeance, type LigneRetenue, type RetenueDiverse } from "./retenues";

export async function retenuesOuvertes(cabinetId: string | null, clientId: string, employeeIds: string[]) {
  const [avances, retenues] = await Promise.all([
    prisma.avanceSalaire.findMany({ where: { cabinetId: cabinetId ?? "", clientId, employeeId: { in: employeeIds }, statut: "EN_COURS" } }),
    prisma.retenueSalaire.findMany({ where: { cabinetId: cabinetId ?? "", clientId, employeeId: { in: employeeIds }, statut: "ACTIVE" } }),
  ]);
  return (employeeId: string) => ({
    avances: avances.filter((a) => a.employeeId === employeeId).map((a) => ({ id: a.id, type: a.type as Avance["type"], libelle: a.libelle, montant: a.montant, statut: a.statut, echeancier: a.echeancier as Echeance[] })),
    retenues: retenues.filter((r) => r.employeeId === employeeId).map((r) => ({ id: r.id, type: r.type as RetenueDiverse["type"], libelle: r.libelle, beneficiaire: r.beneficiaire, mode: r.mode as RetenueDiverse["mode"], valeur: r.valeur, plafondTotal: r.plafondTotal, cumulRetenu: r.cumulRetenu, debut: r.debut, fin: r.fin, statut: r.statut })),
  });
}

export type RetenueManuelle = { libelle: string; montant: number };

/** Retenues d'un salarié pour le mois : échéances et retenues récurrentes, puis retenues ponctuelles saisies. */
export function calculerRetenues(mois: string | null, net: number, ouvertes: { avances: Avance[]; retenues: RetenueDiverse[] }, manuelles: RetenueManuelle[] = []) {
  const auto = mois ? retenuesDuMois(mois, net, ouvertes.avances, ouvertes.retenues) : { lignes: [] as LigneRetenue[], total: 0, netAPayer: Math.round(net), avertissements: [] as string[] };
  let reste = auto.netAPayer;
  const lignes = [...auto.lignes];
  for (const m of manuelles.filter((x) => x.montant > 0 && x.libelle.trim())) {
    const v = Math.min(Math.round(m.montant), reste);
    if (v < m.montant) auto.avertissements.push(`${m.libelle} : retenue limitée au net disponible.`);
    if (v > 0) { lignes.push({ source: "RETENUE", type: "PONCTUELLE", refId: "", libelle: m.libelle.trim(), montant: v, prevu: m.montant, mois: mois ?? "" }); reste -= v; }
  }
  return { lignes, total: lignes.reduce((s, l) => s + l.montant, 0), netAPayer: reste, avertissements: auto.avertissements };
}

/** Après création du bulletin : imputation sur les échéanciers et cumuls des retenues. */
export async function imputerRetenues(payslipId: string, mois: string, lignes: LigneRetenue[]) {
  for (const l of lignes.filter((x) => x.refId)) {
    if (l.source === "AVANCE") {
      const a = await prisma.avanceSalaire.findUnique({ where: { id: l.refId } });
      if (!a) continue;
      const ech = imputerSurEcheancier(a.echeancier as Echeance[], l.montant, mois, payslipId);
      await prisma.avanceSalaire.update({ where: { id: a.id }, data: { echeancier: ech, statut: soldeAvance(ech).solde ? "SOLDE" : "EN_COURS" } });
    } else {
      const r = await prisma.retenueSalaire.findUnique({ where: { id: l.refId } });
      if (!r) continue;
      const cumul = r.cumulRetenu + l.montant;
      await prisma.retenueSalaire.update({ where: { id: r.id }, data: { cumulRetenu: cumul, statut: r.plafondTotal != null && cumul >= r.plafondTotal ? "TERMINEE" : r.statut } });
    }
  }
}

/** Suppression d'une période : les retenues de ses bulletins sont rendues aux échéanciers et aux cumuls. */
export async function annulerRetenues(payslips: { id: string; retenues: unknown }[]) {
  for (const p of payslips) {
    for (const l of ((p.retenues ?? []) as LigneRetenue[]).filter((x) => x.refId)) {
      if (l.source === "AVANCE") {
        const a = await prisma.avanceSalaire.findUnique({ where: { id: l.refId } });
        if (!a) continue;
        const ech = desimputer(a.echeancier as Echeance[], p.id, l.montant);
        await prisma.avanceSalaire.update({ where: { id: a.id }, data: { echeancier: ech, statut: ["ANNULE", "SUSPENDU"].includes(a.statut) ? a.statut : soldeAvance(ech).solde ? "SOLDE" : "EN_COURS" } });
      } else {
        const r = await prisma.retenueSalaire.findUnique({ where: { id: l.refId } });
        if (!r) continue;
        const cumul = Math.max(0, r.cumulRetenu - l.montant);
        await prisma.retenueSalaire.update({ where: { id: r.id }, data: { cumulRetenu: cumul, statut: r.statut === "TERMINEE" && (r.plafondTotal == null || cumul < r.plafondTotal) ? "ACTIVE" : r.statut } });
      }
    }
  }
}
