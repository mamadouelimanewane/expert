// Acomptes, avances, prêts au salarié et retenues diverses (saisies, cessions, autres) : échéanciers et application
// sur le net du mois. Ces retenues se font APRÈS le calcul du net : elles ne changent ni l'impôt ni les cotisations.
import { moisSuivant } from "./periode";

export type Echeance = { mois: string; montant: number; retenu?: number; payslipId?: string | null };
export type Avance = { id: string; type: "ACOMPTE" | "AVANCE" | "PRET"; libelle: string; montant: number; echeancier: Echeance[]; statut: string };
export type RetenueDiverse = { id: string; type: "SAISIE" | "CESSION" | "AUTRE"; libelle: string; mode: "MONTANT" | "POURCENT_NET"; valeur: number; plafondTotal: number | null; cumulRetenu: number; debut: string; fin: string | null; statut: string; beneficiaire?: string | null };
export type LigneRetenue = { source: "AVANCE" | "RETENUE"; type: string; refId: string; libelle: string; montant: number; mois: string; prevu: number };

/** Échéancier en mensualités égales (la dernière absorbe l'arrondi). */
export function echeancier(montant: number, nombre: number, premierMois: string): Echeance[] {
  const n = Math.max(1, Math.floor(nombre));
  const base = Math.floor(montant / n);
  return Array.from({ length: n }, (_, i) => ({ mois: moisSuivant(premierMois, i), montant: i === n - 1 ? Math.round(montant - base * (n - 1)) : base }));
}

const ORDRE: Record<string, number> = { SAISIE: 0, CESSION: 1, ACOMPTE: 2, AVANCE: 3, PRET: 4, AUTRE: 5 };

/**
 * Retenues du mois pour un salarié, dans l'ordre : saisies, cessions, acomptes, avances, prêts, autres.
 * Le total ne dépasse jamais le net : ce qui ne peut pas être retenu est signalé (report à décider).
 * Les échéances d'avances antérieures non encore retenues sont rattrapées.
 */
export function retenuesDuMois(mois: string, net: number, avances: Avance[], retenues: RetenueDiverse[]) {
  const candidates: (LigneRetenue & { ordre: number })[] = [];
  for (const a of avances.filter((x) => x.statut === "EN_COURS")) {
    const du = a.echeancier.filter((e) => e.mois <= mois && (e.retenu ?? 0) < e.montant).reduce((s, e) => s + e.montant - (e.retenu ?? 0), 0);
    if (du > 0) candidates.push({ source: "AVANCE", type: a.type, refId: a.id, libelle: a.libelle, montant: du, prevu: du, mois, ordre: ORDRE[a.type] });
  }
  for (const r of retenues.filter((x) => x.statut === "ACTIVE" && x.debut <= mois && (!x.fin || x.fin >= mois))) {
    let m = r.mode === "POURCENT_NET" ? Math.round((net * r.valeur) / 100) : r.valeur;
    if (r.plafondTotal != null) m = Math.min(m, Math.max(0, r.plafondTotal - r.cumulRetenu));
    if (m > 0) candidates.push({ source: "RETENUE", type: r.type, refId: r.id, libelle: r.beneficiaire ? `${r.libelle} (${r.beneficiaire})` : r.libelle, montant: m, prevu: m, mois, ordre: ORDRE[r.type] });
  }
  candidates.sort((a, b) => a.ordre - b.ordre);
  let reste = Math.max(0, Math.round(net));
  const lignes: LigneRetenue[] = [];
  const avertissements: string[] = [];
  for (const c of candidates) {
    const m = Math.min(c.montant, reste);
    if (m < c.montant) avertissements.push(`${c.libelle} : ${Math.round(c.montant - m).toLocaleString("fr-FR")} F non retenus faute de net suffisant (reportés).`);
    if (m > 0) lignes.push({ source: c.source, type: c.type, refId: c.refId, libelle: c.libelle, montant: Math.round(m), prevu: c.prevu, mois });
    reste -= m;
  }
  if (candidates.some((c) => c.type === "SAISIE" || c.type === "CESSION")) avertissements.push("Saisie ou cession sur salaire : vérifiez que la retenue respecte la quotité saisissable fixée par le droit du travail applicable.");
  const total = lignes.reduce((s, l) => s + l.montant, 0);
  return { lignes, total, netAPayer: Math.round(net) - total, avertissements };
}

/** Répartit un montant retenu sur les échéances dues d'une avance (les plus anciennes d'abord). */
export function imputerSurEcheancier(ech: Echeance[], montant: number, mois: string, payslipId: string): Echeance[] {
  let reste = montant;
  return ech.map((e) => {
    if (reste <= 0 || e.mois > mois) return e;
    const du = e.montant - (e.retenu ?? 0);
    if (du <= 0) return e;
    const m = Math.min(du, reste);
    reste -= m;
    return { ...e, retenu: (e.retenu ?? 0) + m, payslipId };
  });
}

/** Annule l'imputation d'un bulletin (suppression de la période). */
export function desimputer(ech: Echeance[], payslipId: string, montant: number): Echeance[] {
  let reste = montant;
  return [...ech].reverse().map((e) => {
    if (reste <= 0 || e.payslipId !== payslipId || !e.retenu) return e;
    const m = Math.min(e.retenu, reste);
    reste -= m;
    return { ...e, retenu: e.retenu - m, payslipId: e.retenu - m > 0 ? e.payslipId : null };
  }).reverse();
}

export function soldeAvance(ech: Echeance[]) {
  const total = ech.reduce((s, e) => s + e.montant, 0), retenu = ech.reduce((s, e) => s + (e.retenu ?? 0), 0);
  return { total, retenu, restant: total - retenu, solde: retenu >= total };
}

/** Réaménagement : le restant dû est réparti sur de nouvelles échéances à partir d'un mois donné. */
export function reechelonner(ech: Echeance[], nombre: number, aPartirDe: string): Echeance[] {
  const faites = ech.filter((e) => (e.retenu ?? 0) > 0).map((e) => ({ ...e, montant: e.retenu ?? 0 }));
  const restant = soldeAvance(ech).restant;
  return restant > 0 ? [...faites, ...echeancier(restant, nombre, aPartirDe)] : faites;
}
