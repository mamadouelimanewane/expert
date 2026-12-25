// Règles bancaires : une ligne de relevé dont le libellé contient un motif est affectée au compte de la règle.
// Priorité : règle du dossier avant règle du cabinet, puis priorité saisie, puis motif le plus long.
import type { Ligne } from "./journal";

export type Regle = { id: string; clientId: string | null; motif: string; sens: string; compte: string; tiersId: string | null; tauxTVA: number; libelle: string | null; priorite: number; actif: boolean };
export const normaliser = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const r2 = (n: number) => Math.round(n * 100) / 100;

export function regleApplicable(ligne: { libelle: string; sens: string }, regles: Regle[]): Regle | null {
  const t = ` ${normaliser(ligne.libelle)} `;
  return regles
    .filter((r) => r.actif && (r.sens === "TOUS" || r.sens === ligne.sens) && normaliser(r.motif) && t.includes(` ${normaliser(r.motif)} `))
    .sort((a, b) => Number(!!b.clientId) - Number(!!a.clientId) || b.priorite - a.priorite || normaliser(b.motif).length - normaliser(a.motif).length)[0] ?? null;
}

/** Lignes de l'écriture : compte de la règle (HT) + TVA déductible ou collectée, contre la banque. */
export function lignesDepuisRegle(r: Regle, ligne: { libelle: string; sens: string; montant: number }, compteBanque: string, comptesTVA: { deductible: string; collectee: string }): Ligne[] {
  const lib = (r.libelle || ligne.libelle).slice(0, 200);
  const ht = r.tauxTVA ? r2(ligne.montant / (1 + r.tauxTVA / 100)) : ligne.montant;
  const tva = r2(ligne.montant - ht);
  if (ligne.sens === "OUT") return [{ compte: r.compte, tiersId: r.tiersId, libelle: lib, debit: ht, credit: 0 }, ...(tva ? [{ compte: comptesTVA.deductible, libelle: `TVA ${lib}`.slice(0, 200), debit: tva, credit: 0 }] : []), { compte: compteBanque, libelle: lib, debit: 0, credit: ligne.montant }];
  return [{ compte: compteBanque, libelle: lib, debit: ligne.montant, credit: 0 }, { compte: r.compte, tiersId: r.tiersId, libelle: lib, debit: 0, credit: ht }, ...(tva ? [{ compte: comptesTVA.collectee, libelle: `TVA ${lib}`.slice(0, 200), debit: 0, credit: tva }] : [])];
}

/** Motif d'un libellé : ses deux premiers mots significatifs, chiffres et références écartés. */
export function motifDe(libelle: string): string {
  const mots = normaliser(libelle).split(" ").filter((m) => m.length > 2 && !/\d/.test(m) && !["vir", "virement", "prlv", "prelevement", "paiement", "carte", "cb", "sepa", "ref", "the", "des", "par", "pour"].includes(m));
  return mots.slice(0, 2).join(" ");
}

/** Règles à proposer : un même motif rapproché au moins `seuil` fois avec le même compte de contrepartie. */
export function reglesAProposer(observations: { libelle: string; sens: string; compte: string }[], existantes: Regle[], seuil = 3) {
  const groupes = new Map<string, Map<string, number>>();
  for (const o of observations) {
    const m = motifDe(o.libelle);
    if (!m) continue;
    const k = `${m}|${o.sens}`;
    const g = groupes.get(k) ?? new Map<string, number>();
    g.set(o.compte, (g.get(o.compte) ?? 0) + 1);
    groupes.set(k, g);
  }
  const res: { motif: string; sens: string; compte: string; occurrences: number }[] = [];
  for (const [k, g] of groupes) {
    const [motif, sens] = k.split("|");
    const tot = [...g.values()].reduce((a, b) => a + b, 0);
    const [compte, n] = [...g.entries()].sort((a, b) => b[1] - a[1])[0];
    if (n >= seuil && n / tot >= 0.8 && !existantes.some((r) => normaliser(r.motif) === motif)) res.push({ motif, sens, compte, occurrences: n });
  }
  return res.sort((a, b) => b.occurrences - a.occurrences);
}
