// Agrégats d'un dossier tirés de la balance de l'exercice (écritures validées,
// à-nouveaux compris) : de quoi pré-remplir les simulateurs fiscaux.

export type SoldeCompte = { compte: string; debit: number; credit: number };
export type Agregats = {
  capital: number; reserveLegale: number; reportANouveau: number; resultatNet: number;
  chiffreAffaires: number; resultatExploitation: number; comptes: number;
};

const r = (n: number) => Math.round(n);
const solde = (l: SoldeCompte[], test: (c: string) => boolean, sens: "credit" | "debit" = "credit") =>
  l.filter((x) => test(x.compte)).reduce((t, x) => t + (sens === "credit" ? x.credit - x.debit : x.debit - x.credit), 0);

export function calculerAgregats(lignes: SoldeCompte[]): Agregats {
  const commence = (...p: string[]) => (c: string) => p.some((x) => c.startsWith(x));
  // Résultat de l'exercice : produits moins charges des classes 6 à 8.
  const resultatNet = solde(lignes, commence("6", "7", "8"));
  // Résultat d'exploitation SYSCOHADA (approché) : produits 70 à 75, 781 et 791, moins charges 60 à 66, 681 et 691.
  const produitsExpl = solde(lignes, commence("70", "71", "72", "73", "75", "781", "791"));
  const chargesExpl = solde(lignes, commence("60", "61", "62", "63", "64", "65", "66", "681", "691"), "debit");
  return {
    capital: r(solde(lignes, commence("101", "102", "103", "104"))),
    reserveLegale: r(solde(lignes, commence("111"))),
    reportANouveau: r(solde(lignes, commence("121")) - solde(lignes, commence("129"), "debit")),
    resultatNet: r(resultatNet),
    chiffreAffaires: r(solde(lignes, commence("701", "702", "703", "704", "705", "706", "707"))),
    resultatExploitation: r(produitsExpl - chargesExpl),
    comptes: new Set(lignes.map((l) => l.compte)).size,
  };
}
