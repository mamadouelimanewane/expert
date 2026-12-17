// ─────────────────────────────────────────────────────────────────────────────
// Revue analytique d'une balance : comparaison N / N-1 par cycle de révision.
//
// Tous les chiffres sont calculés ici, de façon vérifiable. L'IA n'intervient
// qu'ensuite, pour rédiger les commentaires et les questions au client à partir
// de ces chiffres : elle ne calcule rien et ne voit pas d'autres données.
// ─────────────────────────────────────────────────────────────────────────────

export type CompteBalance = { numero: string; intitule: string; debit: number; credit: number };

export type Cycle = { id: string; nom: string; prefixes: string[] };

/** Cycles de révision SYSCOHADA ; un compte va au cycle dont le préfixe est le plus long. */
export const CYCLES: Cycle[] = [
  { id: "capitaux", nom: "Capitaux propres et dettes financières", prefixes: ["1"] },
  { id: "immobilisations", nom: "Immobilisations", prefixes: ["2", "68", "78", "81", "82"] },
  { id: "stocks", nom: "Stocks", prefixes: ["3", "603", "73"] },
  { id: "fournisseurs", nom: "Achats et fournisseurs", prefixes: ["40", "60", "61", "62", "63"] },
  { id: "clients", nom: "Ventes et clients", prefixes: ["41", "70", "71", "72"] },
  { id: "personnel", nom: "Personnel et organismes sociaux", prefixes: ["42", "43", "66"] },
  { id: "etat", nom: "État, impôts et taxes", prefixes: ["44", "64", "89"] },
  { id: "tresorerie", nom: "Trésorerie", prefixes: ["5", "67", "77"] },
  { id: "divers", nom: "Autres tiers, charges et produits", prefixes: ["45", "46", "47", "48", "49", "65", "69", "74", "75", "76", "79", "83", "84", "85", "86", "87", "88"] },
];

export function cycleDuCompte(numero: string): Cycle | null {
  let meilleur: Cycle | null = null;
  let longueur = 0;
  for (const c of CYCLES) for (const p of c.prefixes) {
    if (numero.startsWith(p) && p.length > longueur) { meilleur = c; longueur = p.length; }
  }
  return meilleur;
}

const solde = (c: CompteBalance) => (Number(c.debit) || 0) - (Number(c.credit) || 0);
const somme = (lignes: CompteBalance[], filtre: (n: string) => boolean) => lignes.filter((l) => filtre(l.numero)).reduce((s, l) => s + solde(l), 0);
const arrondi = (n: number) => Math.round(n);

export type Indicateurs = {
  chiffreAffaires: number;
  achatsConsommes: number;
  margeBrute: number;
  tauxMargeBrute: number | null;
  chargesPersonnel: number;
  poidsPersonnel: number | null;
  resultat: number;
  creancesClients: number;
  dettesFournisseurs: number;
  delaiClientsJours: number | null;
  delaiFournisseursJours: number | null;
  tresorerieNette: number;
  capitauxPropres: number;
};

/** Indicateurs clés, en valeurs positives pour la lecture (produits et dettes inversés). */
export function indicateurs(lignes: CompteBalance[]): Indicateurs {
  const ca = -somme(lignes, (n) => n.startsWith("70"));
  const achats = somme(lignes, (n) => /^60/.test(n));
  const personnel = somme(lignes, (n) => n.startsWith("66"));
  const charges = somme(lignes, (n) => /^6/.test(n) || /^8[1357]/.test(n) || n.startsWith("89"));
  const produits = -somme(lignes, (n) => /^7/.test(n) || /^8[2468]/.test(n));
  const clients = somme(lignes, (n) => n.startsWith("41"));
  const fournisseurs = -somme(lignes, (n) => n.startsWith("40"));
  const achatsTotal = somme(lignes, (n) => /^6[0-3]/.test(n));
  return {
    chiffreAffaires: arrondi(ca),
    achatsConsommes: arrondi(achats),
    margeBrute: arrondi(ca - achats),
    tauxMargeBrute: ca > 0 ? Math.round(((ca - achats) / ca) * 1000) / 10 : null,
    chargesPersonnel: arrondi(personnel),
    poidsPersonnel: ca > 0 ? Math.round((personnel / ca) * 1000) / 10 : null,
    resultat: arrondi(produits - charges),
    creancesClients: arrondi(clients),
    dettesFournisseurs: arrondi(fournisseurs),
    // Délais sur montants TTC estimés (TVA 18 %) : ordre de grandeur, pas un calcul fiscal.
    delaiClientsJours: ca > 0 ? Math.round((clients / (ca * 1.18)) * 360) : null,
    delaiFournisseursJours: achatsTotal > 0 ? Math.round((fournisseurs / (achatsTotal * 1.18)) * 360) : null,
    tresorerieNette: arrondi(somme(lignes, (n) => n.startsWith("5"))),
    capitauxPropres: arrondi(-somme(lignes, (n) => /^1[0-4]/.test(n))),
  };
}

export type VariationCompte = {
  numero: string;
  intitule: string;
  soldeN: number;
  soldeN1: number;
  variation: number;
  variationPct: number | null;
  motif: "hausse" | "baisse" | "nouveau" | "disparu" | "changement_de_sens";
};

export type CycleAnalyse = {
  id: string;
  nom: string;
  totalN: number;
  totalN1: number;
  variation: number;
  comptesSignificatifs: VariationCompte[];
};

export type ResultatRevue = {
  seuil: number;
  indicateursN: Indicateurs;
  indicateursN1: Indicateurs;
  cycles: CycleAnalyse[];
  comptesHorsCycle: string[];
};

/**
 * Seuil de signification de la revue : 1 % du chiffre d'affaires ou, à défaut,
 * 0,5 % du total des débits ; jamais moins de 100 000 FCFA.
 */
export function seuilRevue(lignes: CompteBalance[]) {
  const ca = Math.abs(somme(lignes, (n) => n.startsWith("70")));
  const debits = lignes.reduce((s, l) => s + Math.max(0, Number(l.debit) || 0), 0);
  const base = ca > 0 ? ca * 0.01 : debits * 0.005;
  return Math.max(100_000, Math.round(base));
}

export function comparerBalances(n: CompteBalance[], n1: CompteBalance[], seuilImpose?: number): ResultatRevue {
  const seuil = seuilImpose ?? seuilRevue(n);
  const parNumero = new Map<string, { intitule: string; n: number; n1: number }>();
  for (const l of n) { const e = parNumero.get(l.numero) ?? { intitule: l.intitule, n: 0, n1: 0 }; e.n += solde(l); parNumero.set(l.numero, e); }
  for (const l of n1) { const e = parNumero.get(l.numero) ?? { intitule: l.intitule, n: 0, n1: 0 }; e.n1 += solde(l); if (!e.intitule) e.intitule = l.intitule; parNumero.set(l.numero, e); }

  const cycles = new Map<string, CycleAnalyse>(CYCLES.map((c) => [c.id, { id: c.id, nom: c.nom, totalN: 0, totalN1: 0, variation: 0, comptesSignificatifs: [] }]));
  const horsCycle: string[] = [];

  for (const [numero, e] of parNumero) {
    const cycle = cycleDuCompte(numero);
    if (!cycle) { horsCycle.push(numero); continue; }
    const c = cycles.get(cycle.id)!;
    c.totalN += e.n; c.totalN1 += e.n1;
    const variation = e.n - e.n1;
    const significatif = Math.abs(variation) >= seuil && (e.n1 === 0 || Math.abs(variation / e.n1) >= 0.2);
    if (!significatif) continue;
    const motif: VariationCompte["motif"] =
      Math.abs(e.n1) < 1 ? "nouveau"
      : Math.abs(e.n) < 1 ? "disparu"
      : Math.sign(e.n) !== Math.sign(e.n1) ? "changement_de_sens"
      : Math.abs(e.n) > Math.abs(e.n1) ? "hausse" : "baisse";
    c.comptesSignificatifs.push({
      numero, intitule: e.intitule, soldeN: arrondi(e.n), soldeN1: arrondi(e.n1), variation: arrondi(variation),
      variationPct: Math.abs(e.n1) >= 1 ? Math.round((variation / Math.abs(e.n1)) * 1000) / 10 : null,
      motif,
    });
  }

  const liste = [...cycles.values()].map((c) => ({
    ...c,
    totalN: arrondi(c.totalN), totalN1: arrondi(c.totalN1), variation: arrondi(c.totalN - c.totalN1),
    comptesSignificatifs: c.comptesSignificatifs.sort((a, b) => Math.abs(b.variation) - Math.abs(a.variation)).slice(0, 12),
  }));

  return { seuil, indicateursN: indicateurs(n), indicateursN1: indicateurs(n1), cycles: liste, comptesHorsCycle: horsCycle.sort() };
}

/** Lecture tolérante du JSON stocké pour une balance importée. */
export function lignesBalance(json: unknown): CompteBalance[] {
  if (!Array.isArray(json)) return [];
  return json
    .map((l) => l as Record<string, unknown>)
    .filter((l) => typeof l?.numero === "string" || typeof l?.numero === "number")
    .map((l) => ({ numero: String(l.numero).trim(), intitule: String(l.intitule ?? ""), debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 }));
}
