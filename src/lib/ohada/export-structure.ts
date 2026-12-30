import type { ReportLine } from "./types";

// Export structuré des états financiers (format de travail, NON officiel) : une ligne par poste SYSCOHADA révisé, avec
// l'identification de l'entité. Sert à alimenter une Centrale des bilans, une banque ou un portail de dépôt après
// conversion au format qu'ils exigent ; ce format-là n'est pas reproduit ici faute de spécification publiée vérifiée.

type Ident = { raisonSociale: string; nif: string; rccm: string; pays: string; formeJuridique: string; exercice: number; debut: string; fin: string; source: string };

const cel = (v: string | number) => { const s = String(v); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function lignesExport(etats: { actif: ReportLine[]; passif: ReportLine[]; resultat: ReportLine[] }) {
  return ([["BILAN_ACTIF", etats.actif], ["BILAN_PASSIF", etats.passif], ["COMPTE_RESULTAT", etats.resultat]] as const)
    .flatMap(([etat, ls]) => ls.map((l) => ({ etat, code: l.code, libelle: l.label, brutN: l.brutN, amortN: l.amortN, netN: l.netN, netN1: l.netN1, total: Boolean(l.isTotal || l.isSIG) })));
}

export function exportCSV(ident: Ident, etats: { actif: ReportLine[]; passif: ReportLine[]; resultat: ReportLine[] }) {
  const tete = [
    ["# Export structuré des états financiers SYSCOHADA révisé — format de travail Cabinet 360, non officiel"],
    ["# Raison sociale", ident.raisonSociale], ["# NINEA / NIF", ident.nif], ["# RCCM", ident.rccm], ["# Pays", ident.pays], ["# Forme juridique", ident.formeJuridique],
    ["# Exercice", ident.exercice, ident.debut, ident.fin], ["# Source des chiffres", ident.source], ["# Montants en FCFA"],
    ["etat", "code", "libelle", "brut_N", "amort_deprec_N", "net_N", "net_N1", "ligne_total"],
  ];
  const corps = lignesExport(etats).map((l) => [l.etat, l.code, l.libelle, l.brutN, l.amortN, l.netN, l.netN1, l.total ? "oui" : "non"]);
  return "\uFEFF" + [...tete, ...corps].map((r) => r.map(cel).join(";")).join("\r\n");
}
