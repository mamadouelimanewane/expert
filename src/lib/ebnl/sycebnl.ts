// Référentiel SYCEBNL (Acte uniforme OHADA relatif au système comptable des
// entités à but non lucratif, en vigueur depuis le 1er janvier 2024).
// Plan de comptes propre aux EBNL et modèles du Bilan et du Compte de résultat
// des associations et ordres professionnels, d'après les tableaux de
// correspondance du texte (pages 395-396). Les comptes non repris ici suivent
// le SYSCOHADA révisé, auquel le SYCEBNL renvoie pour les cas non prévus.
// Modèle à faire valider par un praticien avant la première publication.

export type Compte = { numero: string; intitule: string };

/** Comptes propres aux EBNL (classes 1, 6, 7 et 8) ; les autres suivent le SYSCOHADA révisé. */
export const COMPTES_SYCEBNL: Compte[] = [
  { numero: "10", intitule: "Dotation" },
  { numero: "101", intitule: "Dotation non consomptible sans droit de reprise" },
  { numero: "102", intitule: "Dotation non consomptible avec droit de reprise" },
  { numero: "103", intitule: "Droit d'entrée" },
  { numero: "104", intitule: "Dotation consomptible" },
  { numero: "106", intitule: "Écarts de réévaluation" },
  { numero: "11", intitule: "Réserves" },
  { numero: "112", intitule: "Réserves statutaires ou contractuelles" },
  { numero: "118", intitule: "Autres réserves" },
  { numero: "12", intitule: "Report à nouveau" },
  { numero: "121", intitule: "Report à nouveau des excédents" },
  { numero: "128", intitule: "Résultat net en instance d'affectation" },
  { numero: "129", intitule: "Report à nouveau des déficits" },
  { numero: "13", intitule: "Résultat net de l'exercice" },
  { numero: "131", intitule: "Excédent de l'exercice" },
  { numero: "139", intitule: "Déficit de l'exercice" },
  { numero: "14", intitule: "Subventions d'investissement" },
  { numero: "141", intitule: "Subventions d'équipement" },
  { numero: "148", intitule: "Autres subventions d'investissement" },
  { numero: "15", intitule: "Provisions réglementées et fonds assimilés" },
  { numero: "16", intitule: "Fonds affectés et provenant de dons ou legs d'immobilisations" },
  { numero: "161", intitule: "Fonds projet de développement — avances de fonds à justifier" },
  { numero: "162", intitule: "Fonds affectés aux investissements du projet de développement — bailleurs de fonds" },
  { numero: "163", intitule: "Fonds affectés aux investissements du projet de développement — État" },
  { numero: "164", intitule: "Fonds affectés aux investissements des autres organismes de financement assimilés" },
  { numero: "165", intitule: "Fonds affectés à un projet spécifique" },
  { numero: "167", intitule: "Fonds provenant de dons et legs d'immobilisations" },
  { numero: "168", intitule: "Autres fonds affectés" },
  { numero: "169", intitule: "Fonds affectés à recevoir" },
  { numero: "17", intitule: "Fonds reportés" },
  { numero: "171", intitule: "Donation temporaire d'usufruit" },
  { numero: "172", intitule: "Donations et legs non encore reçus d'immobilisations destinées à la vente" },
  { numero: "178", intitule: "Autres fonds reportés" },
  { numero: "603", intitule: "Variations des stocks de biens achetés et reçus en dons en nature à distribuer" },
  { numero: "635", intitule: "Cotisations" },
  { numero: "636", intitule: "Frais de recherche de fonds" },
  { numero: "652", intitule: "Subventions accordées par l'entité" },
  { numero: "654", intitule: "Dons en nature courants à distribuer" },
  { numero: "661", intitule: "Rémunérations directes versées au personnel national" },
  { numero: "662", intitule: "Rémunérations directes versées au personnel non national" },
  { numero: "70", intitule: "Revenus" },
  { numero: "701", intitule: "Cotisations des adhérents" },
  { numero: "702", intitule: "Quote-part de fonds d'administration transférés" },
  { numero: "703", intitule: "Quote-part de dotation consomptible transférée" },
  { numero: "704", intitule: "Revenus liés à la générosité" },
  { numero: "7041", intitule: "Dons" },
  { numero: "7042", intitule: "Legs" },
  { numero: "7043", intitule: "Deniers du culte" },
  { numero: "7044", intitule: "Zakat, dîme, quête et assimilées" },
  { numero: "7045", intitule: "Célébrations" },
  { numero: "7046", intitule: "Mécénats" },
  { numero: "7047", intitule: "Parrainage" },
  { numero: "7048", intitule: "Autres revenus liés à la générosité" },
  { numero: "705", intitule: "Ventes de marchandises, services et produits finis" },
  { numero: "7051", intitule: "Ventes de marchandises" },
  { numero: "7052", intitule: "Services vendus" },
  { numero: "7053", intitule: "Ventes de produits finis" },
  { numero: "706", intitule: "Revenus des manifestations" },
  { numero: "707", intitule: "Produits accessoires" },
  { numero: "708", intitule: "Autres revenus" },
  { numero: "71", intitule: "Subventions d'exploitation" },
  { numero: "711", intitule: "Subventions d'exploitation versées par l'État et les collectivités publiques" },
  { numero: "713", intitule: "Subventions d'exploitation versées par les organismes nationaux et internationaux" },
  { numero: "718", intitule: "Autres subventions d'exploitation" },
  { numero: "752", intitule: "Contribution du fondateur" },
  { numero: "754", intitule: "Dons en nature courants" },
  { numero: "79", intitule: "Reprises de provisions, de dépréciations et autres" },
  { numero: "792", intitule: "Reprises de fonds affectés et provenant des dons et legs d'immobilisations" },
  { numero: "7923", intitule: "Reprises de fonds affectés provenant de dons et legs d'immobilisations" },
  { numero: "7925", intitule: "Reprises de fonds affectés à un projet spécifique" },
  { numero: "7928", intitule: "Autres reprises de fonds affectés" },
  { numero: "796", intitule: "Reprises des fonds reportés" },
  { numero: "799", intitule: "Reprises de subventions d'investissement" },
  { numero: "8311", intitule: "Dons en nature H.A.O. non affectés" },
  { numero: "8315", intitule: "Dons en nature H.A.O. affectés" },
  { numero: "842", intitule: "Contributions volontaires en nature" },
  { numero: "843", intitule: "Contributions volontaires en numéraire" },
  { numero: "88", intitule: "Subventions d'équilibre" },
];

export function intituleSycebnl(numero: string): string | null {
  for (let n = numero.length; n >= 2; n--) { const c = COMPTES_SYCEBNL.find((x) => x.numero === numero.slice(0, n)); if (c) return c.intitule; }
  return null;
}

/** Solde par compte (débit − crédit) à partir des lignes d'écritures. */
export function soldes(ecritures: { debitCompte: string; creditCompte: string; montant: number }[]): Map<string, number> {
  const s = new Map<string, number>();
  for (const e of ecritures) {
    s.set(e.debitCompte, (s.get(e.debitCompte) ?? 0) + e.montant);
    s.set(e.creditCompte, (s.get(e.creditCompte) ?? 0) - e.montant);
  }
  return s;
}

// Un filtre de comptes : préfixes inclus, avec exclusions éventuelles.
type Filtre = { inclus: string[]; exclus?: string[]; sens?: "debiteur" | "crediteur" };
const f = (inclus: string[], exclus: string[] = [], sens?: "debiteur" | "crediteur"): Filtre => ({ inclus, exclus, sens });

function somme(s: Map<string, number>, filtre: Filtre): number {
  let t = 0;
  for (const [compte, solde] of s) {
    if (!filtre.inclus.some((p) => compte.startsWith(p))) continue;
    if (filtre.exclus?.some((p) => compte.startsWith(p))) continue;
    if (filtre.sens === "debiteur" && solde <= 0) continue;
    if (filtre.sens === "crediteur" && solde >= 0) continue;
    t += solde;
  }
  return t;
}

type LigneActif = { ref: string; libelle: string; brut?: Filtre; amort?: Filtre; total?: string[] };
type LignePassif = { ref: string; libelle: string; comptes?: Filtre; total?: string[] };

export const BILAN_ACTIF: LigneActif[] = [
  { ref: "AB", libelle: "Immobilisations incorporelles reçues ou en usufruit (dons et legs)", brut: f(["201"]), amort: f(["280", "2901"]) },
  { ref: "AC", libelle: "Immobilisations corporelles et financières reçues (dons et legs)", brut: f(["202", "203", "204", "205"]), amort: f(["2902"]) },
  { ref: "AE", libelle: "Brevets, licences, logiciels et droits similaires", brut: f(["212", "213", "214", "2193"]), amort: f(["2812", "2813", "2814", "2912", "2913", "2914"]) },
  { ref: "AF", libelle: "Autres immobilisations incorporelles", brut: f(["218", "2198"]), amort: f(["2818", "2918", "2919"]) },
  { ref: "AG", libelle: "Avances et acomptes versés sur immobilisations incorporelles", brut: f(["251"]), amort: f(["2951"]) },
  { ref: "AI", libelle: "Terrains", brut: f(["22"]), amort: f(["282", "292"]) },
  { ref: "AJ", libelle: "Bâtiments", brut: f(["231", "232", "233", "2391", "2392", "2393", "2396"]), amort: f(["2831", "2832", "2833", "2931", "2932", "2933", "2939"]) },
  { ref: "AK", libelle: "Aménagements, agencements et installations", brut: f(["234", "235", "238", "2394", "2395", "2398"]), amort: f(["2834", "2835", "2838", "2934", "2935", "2938"]) },
  { ref: "AL", libelle: "Matériel, mobilier et actifs biologiques", brut: f(["24"], ["245", "2495"]), amort: f(["284", "294"], ["2845", "2945"]) },
  { ref: "AM", libelle: "Matériel de transport", brut: f(["245", "2495"]), amort: f(["2845", "2945"]) },
  { ref: "AN", libelle: "Avances et acomptes versés sur immobilisations corporelles", brut: f(["252"]), amort: f(["2952"]) },
  { ref: "AX", libelle: "Titres de participation", brut: f(["26"]), amort: f(["296"]) },
  { ref: "AY", libelle: "Autres immobilisations financières", brut: f(["27"]), amort: f(["297"]) },
  { ref: "AZ", libelle: "TOTAL ACTIF IMMOBILISÉ", total: ["AB", "AC", "AE", "AF", "AG", "AI", "AJ", "AK", "AL", "AM", "AN", "AX", "AY"] },
  { ref: "BA", libelle: "Actif circulant H.A.O.", brut: f(["485", "4865"]), amort: f(["498"]) },
  { ref: "BB", libelle: "Stocks et encours", brut: f(["31", "32", "33", "34", "36", "37", "38"]), amort: f(["39"]) },
  { ref: "BC", libelle: "Fournisseurs débiteurs", brut: f(["409"]), amort: f(["490"]) },
  { ref: "BD", libelle: "Adhérents et clients-usagers", brut: f(["41"], ["419"]), amort: f(["491"]) },
  { ref: "BE", libelle: "Autres créances", brut: f(["42", "43", "44", "45", "47"], ["478"], "debiteur"), amort: f(["492", "493", "494", "497"]) },
  { ref: "BT", libelle: "TOTAL ACTIF CIRCULANT", total: ["BA", "BB", "BC", "BD", "BE"] },
  { ref: "BU", libelle: "Titres de placement", brut: f(["50"]), amort: f(["590"]) },
  { ref: "BV", libelle: "Valeurs à encaisser", brut: f(["51"]), amort: f(["591"]) },
  { ref: "BW", libelle: "Banques, établissements financiers et caisse", brut: f(["52", "53", "55", "57"], [], "debiteur"), amort: f(["592", "593", "595"]) },
  { ref: "BX", libelle: "TOTAL TRÉSORERIE-ACTIF", total: ["BU", "BV", "BW"] },
  { ref: "BY", libelle: "Écart de conversion-Actif", brut: f(["478"]) },
  { ref: "BZ", libelle: "TOTAL GÉNÉRAL", total: ["AZ", "BT", "BX", "BY"] },
];

export const BILAN_PASSIF: LignePassif[] = [
  { ref: "CA", libelle: "Dotation non consomptible sans droit de reprise", comptes: f(["101"]) },
  { ref: "CB", libelle: "Dotation non consomptible avec droit de reprise", comptes: f(["102"]) },
  { ref: "CC", libelle: "Droit d'entrée", comptes: f(["103"]) },
  { ref: "CD", libelle: "Dotation consomptible", comptes: f(["104"]) },
  { ref: "CE", libelle: "Écarts de réévaluation", comptes: f(["106"]) },
  { ref: "CF", libelle: "Réserves", comptes: f(["11"]) },
  { ref: "CG", libelle: "Report à nouveau (+ ou −)", comptes: f(["12"]) },
  { ref: "CH", libelle: "Résultat net de l'exercice (excédent + ou déficit −)", comptes: f(["13"]) },
  { ref: "CI", libelle: "Subventions d'investissement", comptes: f(["14"]) },
  { ref: "CJ", libelle: "Provisions réglementées", comptes: f(["15"]) },
  { ref: "CK", libelle: "TOTAL FONDS PROPRES ET ASSIMILÉS", total: ["CA", "CB", "CC", "CD", "CE", "CF", "CG", "CH", "CI", "CJ"] },
  { ref: "CW", libelle: "Fonds affectés et provenant de dons et legs d'immobilisations", comptes: f(["16"]) },
  { ref: "CX", libelle: "Fonds reportés", comptes: f(["17"]) },
  { ref: "CY", libelle: "TOTAL FONDS AFFECTÉS ET REPORTÉS", total: ["CW", "CX"] },
  { ref: "CZ", libelle: "TOTAL RESSOURCES PROPRES ET ASSIMILÉES", total: ["CK", "CY"] },
  { ref: "DA", libelle: "Emprunts et dettes financières", comptes: f(["181", "182", "183", "185", "186", "188"]) },
  { ref: "DB", libelle: "Dettes de location-acquisition", comptes: f(["187"]) },
  { ref: "DC", libelle: "Provisions pour risques et charges", comptes: f(["19"]) },
  { ref: "DD", libelle: "TOTAL DETTES FINANCIÈRES ET RESSOURCES ASSIMILÉES", total: ["DA", "DB", "DC"] },
  { ref: "DE", libelle: "TOTAL RESSOURCES STABLES", total: ["CZ", "DD"] },
  { ref: "DF", libelle: "Dettes circulantes H.A.O.", comptes: f(["481", "484", "4861", "488", "4998"]) },
  { ref: "DG", libelle: "Adhérents et clients-usagers créditeurs", comptes: f(["419"]) },
  { ref: "DH", libelle: "Fournisseurs", comptes: f(["40"], ["409"]) },
  { ref: "DI", libelle: "Autres dettes", comptes: f(["42", "43", "44", "45", "47", "499", "599"], ["479", "4998"], "crediteur") },
  { ref: "DV", libelle: "TOTAL PASSIF CIRCULANT", total: ["DF", "DG", "DH", "DI"] },
  { ref: "DW", libelle: "Banques, établissements financiers et crédits de trésorerie", comptes: f(["56", "52", "53"], [], "crediteur") },
  { ref: "DX", libelle: "TOTAL TRÉSORERIE-PASSIF", total: ["DW"] },
  { ref: "DY", libelle: "Écart de conversion-Passif", comptes: f(["479"]) },
  { ref: "DZ", libelle: "TOTAL GÉNÉRAL", total: ["DE", "DV", "DX", "DY"] },
];

type LigneCR = { ref: string; libelle: string; comptes?: Filtre; nature?: "produit" | "charge"; total?: { plus: string[]; moins?: string[] } };

export const COMPTE_RESULTAT: LigneCR[] = [
  { ref: "RA", libelle: "Cotisations", comptes: f(["701"]), nature: "produit" },
  { ref: "RB", libelle: "Dotations consomptibles transférées au compte de résultat", comptes: f(["703"]), nature: "produit" },
  { ref: "RC", libelle: "Revenus liés à la générosité", comptes: f(["704"]), nature: "produit" },
  { ref: "RD", libelle: "Ventes de marchandises", comptes: f(["7051"]), nature: "produit" },
  { ref: "RE", libelle: "Ventes de services et produits finis", comptes: f(["7052", "7053"]), nature: "produit" },
  { ref: "RF", libelle: "Subventions d'exploitation", comptes: f(["71"]), nature: "produit" },
  { ref: "RG", libelle: "Autres produits et transferts de charges", comptes: f(["702", "706", "707", "708", "72", "73", "75", "77", "78"]), nature: "produit" },
  { ref: "RH", libelle: "Reprises de provisions, dépréciations, subventions et autres reprises", comptes: f(["79"]), nature: "produit" },
  { ref: "XA", libelle: "REVENUS DES ACTIVITÉS ORDINAIRES", total: { plus: ["RA", "RB", "RC", "RD", "RE", "RF", "RG", "RH"] } },
  { ref: "TA", libelle: "Achats de biens et services liés à l'activité", comptes: f(["601"]), nature: "charge" },
  { ref: "TB", libelle: "Variation de stocks des achats liés à l'activité", comptes: f(["6031"]), nature: "charge" },
  { ref: "TC", libelle: "Achats de marchandises et matières premières", comptes: f(["602"]), nature: "charge" },
  { ref: "TD", libelle: "Autres achats", comptes: f(["604", "605", "606", "608"]), nature: "charge" },
  { ref: "TE", libelle: "Variation de stocks de marchandises, matières et autres", comptes: f(["6032", "6033", "6034", "6035"]), nature: "charge" },
  { ref: "TF", libelle: "Transports", comptes: f(["61"]), nature: "charge" },
  { ref: "TG", libelle: "Services extérieurs", comptes: f(["62", "63"]), nature: "charge" },
  { ref: "TH", libelle: "Impôts et taxes", comptes: f(["64"]), nature: "charge" },
  { ref: "TI", libelle: "Autres charges", comptes: f(["65"]), nature: "charge" },
  { ref: "TJ", libelle: "Charges de personnel", comptes: f(["66"]), nature: "charge" },
  { ref: "TK", libelle: "Frais financiers et charges assimilées", comptes: f(["67"]), nature: "charge" },
  { ref: "TL", libelle: "Dotations aux amortissements, provisions, dépréciations et autres", comptes: f(["68", "69"]), nature: "charge" },
  { ref: "XB", libelle: "CHARGES DES ACTIVITÉS ORDINAIRES", total: { plus: ["TA", "TB", "TC", "TD", "TE", "TF", "TG", "TH", "TI", "TJ", "TK", "TL"] } },
  { ref: "XC", libelle: "RÉSULTAT DES ACTIVITÉS ORDINAIRES", total: { plus: ["XA"], moins: ["XB"] } },
  { ref: "TM", libelle: "Produits H.A.O.", comptes: f(["82", "84", "86", "88"]), nature: "produit" },
  { ref: "TN", libelle: "Charges H.A.O.", comptes: f(["81", "83", "85", "87"]), nature: "charge" },
  { ref: "XD", libelle: "RÉSULTAT H.A.O.", total: { plus: ["TM"], moins: ["TN"] } },
  { ref: "XE", libelle: "RÉSULTAT NET DE L'EXERCICE (excédent + ou déficit −)", total: { plus: ["XC", "XD"] } },
];

export type LigneEtat = { ref: string; libelle: string; brut?: number; amort?: number; net: number; total: boolean };

export function compteDeResultat(s: Map<string, number>): LigneEtat[] {
  const v = new Map<string, number>();
  return COMPTE_RESULTAT.map((l) => {
    let net: number;
    if (l.total) net = l.total.plus.reduce((t, r) => t + (v.get(r) ?? 0), 0) - (l.total.moins ?? []).reduce((t, r) => t + (v.get(r) ?? 0), 0);
    else { const brut = somme(s, l.comptes!); net = l.nature === "produit" ? -brut : brut; }
    v.set(l.ref, net);
    return { ref: l.ref, libelle: l.libelle, net, total: !!l.total };
  });
}

export function bilan(s: Map<string, number>) {
  const va = new Map<string, number>();
  const actif: LigneEtat[] = BILAN_ACTIF.map((l) => {
    if (l.total) { const net = l.total.reduce((t, r) => t + (va.get(r) ?? 0), 0); va.set(l.ref, net); return { ref: l.ref, libelle: l.libelle, net, total: true }; }
    const brut = somme(s, l.brut!); const amort = l.amort ? -somme(s, l.amort) : 0; const net = brut - amort;
    va.set(l.ref, net); return { ref: l.ref, libelle: l.libelle, brut, amort, net, total: false };
  });
  // Le résultat de l'exercice (classes 6 à 8) entre au passif tant que les comptes ne sont pas soldés.
  const resultat = compteDeResultat(s).find((l) => l.ref === "XE")!.net;
  const vp = new Map<string, number>();
  const passif: LigneEtat[] = BILAN_PASSIF.map((l) => {
    let net: number;
    if (l.total) net = l.total.reduce((t, r) => t + (vp.get(r) ?? 0), 0);
    else net = -somme(s, l.comptes!) + (l.ref === "CH" ? resultat : 0);
    vp.set(l.ref, net); return { ref: l.ref, libelle: l.libelle, net, total: !!l.total };
  });
  return { actif, passif, ecart: (va.get("BZ") ?? 0) - (vp.get("DZ") ?? 0) };
}

/** Système minimal de trésorerie : subventions, dons et legs annuels ≤ 30 millions FCFA. */
export const SEUIL_SMT = 30_000_000;
export function eligibiliteSMT(s: Map<string, number>) {
  const ressources = -(somme(s, f(["7041", "7042", "71"])));
  return { ressources, seuil: SEUIL_SMT, eligible: ressources <= SEUIL_SMT };
}
