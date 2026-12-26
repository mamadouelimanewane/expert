// Multi-établissements : résultat et balance par établissement, contrôle des comptes de liaison (18x). Fonctions pures.
const r2 = (n: number) => Math.round(n * 100) / 100;

export type LigneEtab = { ecritureId: string; compte: string; debit: number; credit: number };
export type EtablissementRef = { id: string; code: string; libelle: string };

/** Comptes de liaison des établissements (SYSCOHADA : 184 à 187), à confirmer selon le plan du dossier. */
export const PREFIXES_LIAISON = ["184", "185", "186", "187"];

export function syntheseEtablissements(lignes: LigneEtab[], etabDeEcriture: Map<string, string | null>, etablissements: EtablissementRef[]) {
  const cles = [...etablissements.map((e) => e.id), "SIEGE"];
  const acc = new Map<string, { produits: number; charges: number; hao: number; liaison: number; classes: Map<string, { debit: number; credit: number }> }>();
  for (const c of cles) acc.set(c, { produits: 0, charges: 0, hao: 0, liaison: 0, classes: new Map() });
  for (const l of lignes) {
    const cle = etabDeEcriture.get(l.ecritureId) ?? "SIEGE";
    const a = acc.get(acc.has(cle) ? cle : "SIEGE")!;
    const classe = l.compte[0];
    const x = a.classes.get(classe) ?? { debit: 0, credit: 0 };
    x.debit += l.debit; x.credit += l.credit; a.classes.set(classe, x);
    if (classe === "7") a.produits += l.credit - l.debit;
    else if (classe === "6") a.charges += l.debit - l.credit;
    else if (classe === "8") a.hao += l.credit - l.debit;
    if (PREFIXES_LIAISON.some((p) => l.compte.startsWith(p))) a.liaison += l.debit - l.credit;
  }
  const libelle = new Map(etablissements.map((e) => [e.id, `${e.code} — ${e.libelle}`]));
  const parEtablissement = cles.map((c) => {
    const a = acc.get(c)!;
    return {
      id: c, libelle: c === "SIEGE" ? "Siège / non ventilé" : libelle.get(c)!,
      produits: r2(a.produits), charges: r2(a.charges), hao: r2(a.hao), resultat: r2(a.produits - a.charges + a.hao), soldeLiaison: r2(a.liaison),
      classes: [...a.classes].sort(([x], [y]) => x.localeCompare(y)).map(([classe, v]) => ({ classe, debit: r2(v.debit), credit: r2(v.credit) })),
    };
  }).filter((e) => e.classes.length || e.id !== "SIEGE");
  const totalLiaison = r2(parEtablissement.reduce((s, e) => s + e.soldeLiaison, 0));
  return {
    parEtablissement,
    resultatTotal: r2(parEtablissement.reduce((s, e) => s + e.resultat, 0)),
    liaison: { total: totalLiaison, equilibre: Math.abs(totalLiaison) < 1, detail: Math.abs(totalLiaison) < 1 ? "Les comptes de liaison se compensent entre établissements." : `Les comptes de liaison ne se compensent pas (écart ${totalLiaison.toLocaleString("fr-FR")}) : une opération entre établissements n'est enregistrée que d'un côté.` },
  };
}
