// Tableau de passage du résultat comptable au résultat fiscal : réintégrations et déductions justifiées ligne par ligne.
// Les propositions automatiques sont des pistes à confirmer : la déductibilité se juge au regard du code des impôts applicable.
export type LignePassage = { type: "REINTEGRATION" | "DEDUCTION"; libelle: string; compte?: string | null; montant: number; origine?: "PROPOSITION" | "SAISIE" };
type L = { compte: string; libelle: string; debit: number; credit: number };
const r = (n: number) => Math.round(n);

const REGLES: { motif: string; test: (l: L) => boolean }[] = [
  { motif: "Impôt sur le résultat (non déductible de sa propre base)", test: (l) => /^89/.test(l.compte) },
  { motif: "Amendes et pénalités", test: (l) => /^6[0-8]/.test(l.compte) && /amende|p[ée]nalit|majoration/i.test(l.libelle) },
  { motif: "Dons et libéralités (déductibles dans une limite : à vérifier)", test: (l) => /^6/.test(l.compte) && /\bdons?\b|lib[ée]ralit|m[ée]c[ée]nat/i.test(l.libelle) },
  { motif: "Cadeaux et réceptions (plafonds à vérifier)", test: (l) => /^6/.test(l.compte) && /cadeau|r[ée]ception/i.test(l.libelle) },
  { motif: "Charges liées aux véhicules de tourisme (quote-part non déductible à vérifier)", test: (l) => /^6(81|25|24|05)/.test(l.compte) && /tourisme|v[ée]hicule particulier|\bvp\b/i.test(l.libelle) },
  { motif: "Charges somptuaires (chasse, pêche, résidences de plaisance)", test: (l) => /^6/.test(l.compte) && /chasse|p[êe]che|yacht|plaisance/i.test(l.libelle) },
];

export function propositionsPassage(lignes: L[]): LignePassage[] {
  const m = new Map<string, LignePassage>();
  for (const l of lignes) {
    const regle = REGLES.find((x) => x.test(l));
    if (!regle) continue;
    const montant = l.debit - l.credit;
    if (Math.abs(montant) < 1) continue;
    const k = `${regle.motif}|${l.compte}`;
    const x = m.get(k) ?? { type: "REINTEGRATION" as const, libelle: regle.motif, compte: l.compte, montant: 0, origine: "PROPOSITION" as const };
    x.montant += montant;
    m.set(k, x);
  }
  return [...m.values()].filter((x) => x.montant > 0).map((x) => ({ ...x, montant: r(x.montant) }));
}

export function totauxPassage(resultatComptable: number, lignes: LignePassage[]) {
  const reintegrations = r(lignes.filter((l) => l.type === "REINTEGRATION").reduce((s, l) => s + l.montant, 0));
  const deductions = r(lignes.filter((l) => l.type === "DEDUCTION").reduce((s, l) => s + l.montant, 0));
  return { resultatComptable: r(resultatComptable), reintegrations, deductions, resultatFiscal: r(resultatComptable + reintegrations - deductions) };
}
