// Annexes « compte d'amortissement » et « provisions » aux modèles publiés sur Sen-ETAFI (DGID), tirées des écritures validées :
// soldes d'ouverture (à-nouveaux), dotations (crédits) et reprises (débits) de l'exercice. Fonctions pures.
// Le modèle d'amortissement suit une nomenclature d'établissement financier (coffres, appartements de fonction) :
// seules les lignes sans ambiguïté sont détaillées, les sous-totaux et le total reprennent tous les comptes.
import type { Remplissage, Valeur } from "@/lib/xlsx/remplir-modele";

export type LigneMvt = { ecritureId: string; compte: string; debit: number; credit: number };
type Mvt = { debut: number; dotations: number; reprises: number; fin: number };
const r = (n: number) => Math.round(n);
const commence = (n: string, p: string[]) => p.some((x) => n.startsWith(x));

/** Mouvements des comptes de contrepartie (amortissements, provisions) : sens crédit = augmentation. */
export function mouvementsComptes(lignes: LigneMvt[], aNouveaux: Set<string>, prefixes: string[]) {
  const par = new Map<string, Mvt>();
  for (const l of lignes) {
    if (!commence(l.compte, prefixes)) continue;
    const m = par.get(l.compte) ?? { debut: 0, dotations: 0, reprises: 0, fin: 0 };
    if (aNouveaux.has(l.ecritureId)) m.debut += l.credit - l.debit;
    else { m.dotations += l.credit; m.reprises += l.debit; }
    m.fin = m.debut + m.dotations - m.reprises;
    par.set(l.compte, m);
  }
  return par;
}

const cumul = (par: Map<string, Mvt>, pref: string[], exclus: string[] = []): Mvt => {
  const t = { debut: 0, dotations: 0, reprises: 0, fin: 0 };
  for (const [c, m] of par) if (commence(c, pref) && !commence(c, exclus)) { t.debut += m.debut; t.dotations += m.dotations; t.reprises += m.reprises; t.fin += m.fin; }
  return t;
};

/** Lignes détaillées du modèle d'amortissement (comptes SYSCOHADA d'amortissement correspondants). */
export const LIGNES_AMORT: { ligne: number; libelle: string; comptes: string[] }[] = [
  { ligne: 4, libelle: "CONSTRUCTION ACQUISITION", comptes: ["2831", "2832", "2833"] },
  { ligne: 5, libelle: "CONSTRUCTION EXPLOITATION AUTRES", comptes: ["2834", "2835", "2838"] },
  { ligne: 6, libelle: "MAT. MOBILIER DE BUREAU", comptes: ["28441", "28443", "28444"] },
  { ligne: 7, libelle: "MATERIEL INFORMATIQUE", comptes: ["28442"] },
  { ligne: 14, libelle: "LOGICIEL", comptes: ["2813"] },
];

export function remplissageCompteAmortissement(lignes: LigneMvt[], aNouveaux: Set<string>): { remplissage: Remplissage; nonDetaille: number; total: number } {
  const par = mouvementsComptes(lignes, aNouveaux, ["28"]);
  const c: Record<string, Valeur> = {};
  const poser = (ligne: number, m: Mvt) => { c[`B${ligne}`] = r(m.debut) || null; c[`C${ligne}`] = r(m.dotations) || null; c[`D${ligne}`] = r(m.reprises) || null; c[`E${ligne}`] = r(m.fin) || null; };
  let detaille = 0;
  for (const l of LIGNES_AMORT) { const m = cumul(par, l.comptes); poser(l.ligne, m); detaille += m.fin; }
  poser(12, cumul(par, ["282", "283", "284"]));
  poser(16, cumul(par, ["281"]));
  const total = cumul(par, ["28"]);
  poser(24, total);
  const verifier = { colonne: "A", lignes: { ...Object.fromEntries(LIGNES_AMORT.map((l) => [l.ligne, l.libelle])), 12: "AMORTISSEMENT IMMOBILISATIONS CORPORELLES", 16: "AMORTISSEMENT IMMOBILISATIONS INCORPORELLES", 24: "TOTAL GENERAL" } };
  return { remplissage: { feuille: "Feuil1", cellules: c, verifier }, nonDetaille: r(total.fin - detaille), total: r(total.fin) };
}

/** Comptes de provisions et de dépréciations, avec leurs mouvements de l'exercice (débit = reprises, crédit = dotations). */
const LIBELLES_PROV: [string, string][] = [
  ["19", "Provisions pour risques et charges"], ["29", "Dépréciations des immobilisations"], ["39", "Dépréciations des stocks"],
  ["49", "Dépréciations des comptes de tiers"], ["59", "Dépréciations des comptes de trésorerie"],
];
export function remplissageProvisions(lignes: LigneMvt[], aNouveaux: Set<string>, intitule: (compte: string) => string): { remplissage: Remplissage; nombre: number } {
  const par = mouvementsComptes(lignes, aNouveaux, LIBELLES_PROV.map(([p]) => p));
  const c: Record<string, Valeur> = {};
  let ligne = 4, totD = 0, totC = 0, nombre = 0;
  for (const [pref, lib] of LIBELLES_PROV) {
    const comptes = [...par.entries()].filter(([k, m]) => k.startsWith(pref) && (r(m.dotations) || r(m.reprises))).sort(([a], [b]) => a.localeCompare(b));
    if (!comptes.length) continue;
    c[`A${ligne}`] = lib; ligne++;
    for (const [k, m] of comptes) {
      c[`A${ligne}`] = `${k} ${intitule(k)}`.trim(); c[`B${ligne}`] = r(m.reprises) || null; c[`C${ligne}`] = r(m.dotations) || null;
      totD += m.reprises; totC += m.dotations; nombre++; ligne++;
    }
  }
  c[`A${ligne + 1}`] = "TOTAL"; c[`B${ligne + 1}`] = r(totD); c[`C${ligne + 1}`] = r(totC);
  return { remplissage: { feuille: "Feuil1", cellules: c }, nombre };
}
