// Multisociété : opérations entre sociétés d'un même groupe. Un tiers d'une société peut représenter une autre société du groupe ;
// les soldes réciproques doivent s'annuler (la créance de A sur B égale la dette de B envers A), et une facture passée chez A
// peut être proposée en miroir chez B. Les écritures miroirs arrivent en brouillon pour revue.
import type { Ligne } from "./journal";

const r = (n: number) => Math.round(n);
const mots = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(sa|sarl|sas|suarl|sasu|gie|ste|societe|groupe|et|de|du|la|le|les)\b/g, " ").split(/[^a-z0-9]+/).filter((m) => m.length > 1));

/** Ressemblance entre deux raisons sociales (0 à 1), formes juridiques et mots vides écartés. */
export function ressemblanceNoms(a: string, b: string) {
  const x = mots(a), y = mots(b);
  if (!x.size || !y.size) return 0;
  let c = 0; for (const m of x) if (y.has(m)) c++;
  return c / Math.max(x.size, y.size);
}

/** Pour chaque paire de sociétés : solde chez A du tiers représentant B, solde chez B du tiers représentant A, et écart. */
export function reciprocites(soldes: { de: string; vers: string; solde: number }[]) {
  const cle = (a: string, b: string) => [a, b].sort().join("|");
  const paires = new Map<string, { a: string; b: string; soldeAchezB: number; soldeBchezA: number }>();
  for (const s of soldes) {
    const k = cle(s.de, s.vers);
    const [a, b] = k.split("|");
    const p = paires.get(k) ?? { a, b, soldeAchezB: 0, soldeBchezA: 0 };
    if (s.de === a) p.soldeAchezB += s.solde; else p.soldeBchezA += s.solde;
    paires.set(k, p);
  }
  return [...paires.values()].map((p) => ({ ...p, soldeAchezB: r(p.soldeAchezB), soldeBchezA: r(p.soldeBchezA), ecart: r(p.soldeAchezB + p.soldeBchezA) }));
}

/** Écriture miroir chez la société liée : tiers inversé (41 ↔ 40), produits ↔ charges, TVA collectée ↔ déductible, sens inversés. */
export function lignesMiroir(lignes: { compte: string; libelle?: string; debit: number; credit: number; tiersId?: string | null }[], ctx: { tiersLieA: string; tiersMiroir: string; comptes: { clients: string; fournisseurs: string; achats: string; ventes: string; tvaCollectee: string; tvaDeductible: string; banque: string } }): Ligne[] {
  return lignes.map((l) => {
    const c = l.compte;
    let compte = c, tiersId: string | null = null;
    if (l.tiersId === ctx.tiersLieA) { compte = c.startsWith("41") ? ctx.comptes.fournisseurs : c.startsWith("40") ? ctx.comptes.clients : c; tiersId = ctx.tiersMiroir; }
    else if (/^7[0-5]/.test(c)) compte = ctx.comptes.achats;
    else if (/^6[0-5]/.test(c)) compte = ctx.comptes.ventes;
    else if (/^443/.test(c)) compte = ctx.comptes.tvaDeductible;
    else if (/^445/.test(c)) compte = ctx.comptes.tvaCollectee;
    else if (/^5/.test(c)) compte = ctx.comptes.banque;
    return { compte, tiersId, libelle: l.libelle, debit: l.credit, credit: l.debit };
  });
}
