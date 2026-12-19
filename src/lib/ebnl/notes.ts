// Notes annexes du SYCEBNL (associations et ordres professionnels, système normal), notes 1 à 35.
// Modèles : SYCEBNL, états financiers, pages 349 à 394 (plan-comptable-ohada.com). Les notes chiffrées sont
// tirées des écritures (détail par compte, exercice N et N−1) ; les notes descriptives sont rédigées par le
// cabinet. Seules les notes utiles sont jointes aux états : une note sans objet n'est pas jointe.
import { intituleSycebnl, soldes } from "./sycebnl";

type E = { date: string; libelle?: string | null; debitCompte: string; creditCompte: string; montant: number };
export type TypeNote = "COMPTES" | "IMMOBILISATIONS" | "TEXTE" | "INDICATEURS" | "BUDGET";
// sens : D = solde débiteur affiché positif ; C = solde créditeur affiché positif ; M = mixte (+ débiteur, − créditeur).
export type DefNote = { numero: string; titre: string; type: TypeNote; comptes?: string[]; exclus?: string[]; sens?: "D" | "C" | "M"; seulement?: "debiteur" | "crediteur"; texteDefaut?: string };

export const NOTES_SYCEBNL: DefNote[] = [
  { numero: "1", titre: "Dettes garanties et engagements", type: "TEXTE", texteDefaut: "Dettes garanties par des sûretés réelles : néant.\nEngagements donnés : néant.\nEngagements reçus (conventions de financement signées non encore encaissées) : à préciser." },
  { numero: "2", titre: "Informations obligatoires", type: "TEXTE", texteDefaut: "Les états financiers de l'exercice sont établis conformément à l'Acte uniforme relatif au système comptable des entités à but non lucratif (SYCEBNL) de l'OHADA.\nMéthodes : coût historique ; amortissement linéaire selon la durée d'utilité ; fonds affectés constatés au passif et repris au rythme des dépenses du projet ; dons en nature évalués à leur valeur vénale.\nDérogations aux principes : néant." },
  { numero: "3", titre: "Événements postérieurs à la clôture", type: "TEXTE", texteDefaut: "Aucun événement significatif postérieur à la clôture n'est à signaler." },
  { numero: "4", titre: "Changements de méthodes, d'estimations et corrections d'erreurs", type: "TEXTE", texteDefaut: "Aucun changement de méthode ou d'estimation ; aucune correction d'erreur au cours de l'exercice." },
  { numero: "5A", titre: "Immobilisations incorporelles", type: "IMMOBILISATIONS", comptes: ["21", "251"] },
  { numero: "5B", titre: "Immobilisations corporelles", type: "IMMOBILISATIONS", comptes: ["22", "23", "24", "252"] },
  { numero: "5C", titre: "Biens pris en location-acquisition", type: "TEXTE", texteDefaut: "Néant." },
  { numero: "5D", titre: "Immobilisations reçues en dons et legs", type: "IMMOBILISATIONS", comptes: ["20"] },
  { numero: "5E", titre: "Amortissements", type: "IMMOBILISATIONS", comptes: ["28"] },
  { numero: "5F", titre: "Dépréciations des immobilisations", type: "IMMOBILISATIONS", comptes: ["29"] },
  { numero: "5G", titre: "Cessions d'immobilisations", type: "COMPTES", comptes: ["812", "822"], sens: "M" },
  { numero: "5H", titre: "Réévaluations effectuées", type: "TEXTE", texteDefaut: "Aucune réévaluation au cours de l'exercice." },
  { numero: "6", titre: "Immobilisations financières", type: "COMPTES", comptes: ["26", "27", "296", "297"], sens: "D" },
  { numero: "7", titre: "Actif et dettes circulants H.A.O.", type: "COMPTES", comptes: ["481", "484", "485", "486", "488", "498"], sens: "M" },
  { numero: "8", titre: "Stocks et encours", type: "COMPTES", comptes: ["3"], sens: "D" },
  { numero: "9", titre: "Adhérents et clients-usagers", type: "COMPTES", comptes: ["41", "491"], exclus: ["419"], sens: "D" },
  { numero: "10", titre: "Autres créances", type: "COMPTES", comptes: ["42", "43", "44", "45", "46", "47"], exclus: ["478", "479"], sens: "D", seulement: "debiteur" },
  { numero: "11", titre: "Titres de placement", type: "COMPTES", comptes: ["50", "590"], sens: "D" },
  { numero: "12", titre: "Valeurs à encaisser", type: "COMPTES", comptes: ["51", "591"], sens: "D" },
  { numero: "13", titre: "Disponibilités", type: "COMPTES", comptes: ["52", "53", "54", "55", "57", "58"], sens: "D", seulement: "debiteur" },
  { numero: "14", titre: "Écarts de conversion", type: "COMPTES", comptes: ["478", "479"], sens: "M" },
  { numero: "15", titre: "Dotation", type: "COMPTES", comptes: ["10"], sens: "C" },
  { numero: "16", titre: "Réserves", type: "COMPTES", comptes: ["11"], sens: "C" },
  { numero: "17A", titre: "Subventions d'investissement et provisions réglementées", type: "COMPTES", comptes: ["14", "15"], sens: "C" },
  { numero: "17B", titre: "Fonds affectés et fonds reportés", type: "COMPTES", comptes: ["16", "17"], sens: "C" },
  { numero: "18A", titre: "Dettes financières et ressources assimilées", type: "COMPTES", comptes: ["18", "19"], sens: "C" },
  { numero: "18B", titre: "Actifs et passifs éventuels", type: "TEXTE", texteDefaut: "Aucun litige ni engagement éventuel significatif connu à la date d'arrêté des comptes." },
  { numero: "19", titre: "Fournisseurs d'exploitation", type: "COMPTES", comptes: ["40"], exclus: ["409"], sens: "C" },
  { numero: "20", titre: "Dettes fiscales et sociales", type: "COMPTES", comptes: ["42", "43", "44"], sens: "C", seulement: "crediteur" },
  { numero: "21", titre: "Autres dettes et provisions à court terme", type: "COMPTES", comptes: ["45", "46", "47", "499", "599"], exclus: ["478", "479"], sens: "C", seulement: "crediteur" },
  { numero: "22", titre: "Banques et crédits de trésorerie", type: "COMPTES", comptes: ["56", "52", "53"], sens: "C", seulement: "crediteur" },
  { numero: "23", titre: "Revenus et autres produits", type: "COMPTES", comptes: ["70", "71", "72", "73", "74", "75", "78"], sens: "C" },
  { numero: "24", titre: "Achats", type: "COMPTES", comptes: ["60"], sens: "D" },
  { numero: "25", titre: "Transports", type: "COMPTES", comptes: ["61"], sens: "D" },
  { numero: "26", titre: "Services extérieurs", type: "COMPTES", comptes: ["62", "63"], sens: "D" },
  { numero: "27", titre: "Impôts et taxes", type: "COMPTES", comptes: ["64"], sens: "D" },
  { numero: "28", titre: "Autres charges", type: "COMPTES", comptes: ["65"], sens: "D" },
  { numero: "29A", titre: "Charges de personnel", type: "COMPTES", comptes: ["66"], sens: "D" },
  { numero: "29B", titre: "Effectifs, masse salariale et personnel", type: "TEXTE", texteDefaut: "Effectif moyen de l'exercice : à préciser (personnel national / non national, bénévoles)." },
  { numero: "30", titre: "Dotations, provisions, dépréciations et reprises", type: "COMPTES", comptes: ["68", "69", "79"], sens: "M" },
  { numero: "31", titre: "Charges et revenus financiers", type: "COMPTES", comptes: ["67", "77"], sens: "M" },
  { numero: "32", titre: "Autres charges et produits H.A.O.", type: "COMPTES", comptes: ["81", "82", "83", "84", "85", "86", "87", "88"], exclus: ["812", "822"], sens: "M" },
  { numero: "33", titre: "Principaux indicateurs financiers", type: "INDICATEURS" },
  { numero: "34", titre: "Informations sociales et environnementales", type: "TEXTE", texteDefaut: "À compléter : actions sociales menées, bénéficiaires, mesures en faveur de l'environnement." },
  { numero: "35", titre: "Tableau d'exécution budgétaire", type: "BUDGET" },
];

const dans = (c: string, d: DefNote) => (d.comptes ?? []).some((p) => c.startsWith(p)) && !(d.exclus ?? []).some((p) => c.startsWith(p));
const arr = (n: number) => Math.round(n);
const annee = (e: E) => Number(e.date.slice(0, 4));

/** Détail par compte d'une note, exercice N et N−1. */
export function noteComptes(d: DefNote, sN: Map<string, number>, sN1: Map<string, number>) {
  const comptes = new Set([...sN.keys(), ...sN1.keys()].filter((c) => dans(c, d)));
  const valeur = (s: number) => (d.sens === "C" ? -s : s);
  const garde = (s: number) => !d.seulement || (d.seulement === "debiteur" ? s > 0 : s < 0);
  const lignes = [...comptes].sort().map((c) => {
    const n = sN.get(c) ?? 0, n1 = sN1.get(c) ?? 0;
    return { compte: c, intitule: intituleSycebnl(c) ?? "", n: garde(n) ? arr(valeur(n)) : 0, n1: garde(n1) ? arr(valeur(n1)) : 0 };
  }).filter((l) => l.n !== 0 || l.n1 !== 0);
  const total = { n: lignes.reduce((t, l) => t + l.n, 0), n1: lignes.reduce((t, l) => t + l.n1, 0) };
  return { lignes, total, variation: total.n - total.n1 };
}

/** Mouvements d'immobilisations (ou d'amortissements) : ouverture, augmentations, diminutions, clôture. */
export function noteImmobilisations(d: DefNote, ecritures: E[], an: number) {
  const amort = (d.comptes ?? []).some((p) => p.startsWith("28") || p.startsWith("29"));
  const m = new Map<string, { ouverture: number; aug: number; dim: number }>();
  const get = (c: string) => { const x = m.get(c) ?? { ouverture: 0, aug: 0, dim: 0 }; m.set(c, x); return x; };
  for (const e of ecritures) {
    const a = annee(e);
    if (a > an) continue;
    for (const [c, debit] of [[e.debitCompte, true], [e.creditCompte, false]] as const) {
      if (!dans(c, d)) continue;
      const x = get(c);
      // Immobilisations : un débit augmente ; amortissements et dépréciations : un crédit augmente.
      const augmente = amort ? !debit : debit;
      if (a < an) x.ouverture += augmente ? e.montant : -e.montant;
      else if (augmente) x.aug += e.montant; else x.dim += e.montant;
    }
  }
  const lignes = [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([compte, x]) => ({ compte, intitule: intituleSycebnl(compte) ?? "", ouverture: arr(x.ouverture), augmentations: arr(x.aug), diminutions: arr(x.dim), cloture: arr(x.ouverture + x.aug - x.dim) })).filter((l) => l.ouverture || l.augmentations || l.diminutions);
  const t = (k: "ouverture" | "augmentations" | "diminutions" | "cloture") => lignes.reduce((s, l) => s + l[k], 0);
  return { lignes, total: { ouverture: t("ouverture"), augmentations: t("augmentations"), diminutions: t("diminutions"), cloture: t("cloture") }, libelles: amort ? { aug: "Dotations", dim: "Reprises et sorties" } : { aug: "Acquisitions et apports", dim: "Cessions et sorties" } };
}

/** Indicateurs de la note 33, calculés sur l'exercice. */
export function indicateurs(s: Map<string, number>) {
  const somme = (pref: string[], signe = 1) => arr([...s.entries()].filter(([c]) => pref.some((p) => c.startsWith(p))).reduce((t, [, v]) => t + v, 0) * signe);
  const ressources = somme(["7"], -1) + somme(["82", "84", "86", "88"], -1);
  const charges = somme(["6"]) + somme(["81", "83", "85", "87", "89"]);
  const generosite = somme(["704", "754", "842", "843"], -1);
  const subventions = somme(["71", "88"], -1);
  const personnel = somme(["66"]);
  const tresorerie = somme(["50", "51", "52", "53", "54", "55", "56", "57", "58"]);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  return [
    { libelle: "Total des ressources de l'exercice", valeur: ressources, unite: "F" },
    { libelle: "Total des emplois (charges) de l'exercice", valeur: charges, unite: "F" },
    { libelle: "Excédent ou déficit", valeur: ressources - charges, unite: "F" },
    { libelle: "Part des ressources liées à la générosité", valeur: pct(generosite, ressources), unite: "%" },
    { libelle: "Part des subventions d'exploitation et d'équilibre", valeur: pct(subventions, ressources), unite: "%" },
    { libelle: "Charges de personnel rapportées aux charges", valeur: pct(personnel, charges), unite: "%" },
    { libelle: "Trésorerie nette de clôture (mouvements de l'exercice)", valeur: tresorerie, unite: "F" },
  ];
}

/** Toutes les notes chiffrées de l'exercice ; les notes descriptives reçoivent leur texte enregistré ou par défaut. */
export function notesAnnexes(ecritures: E[], an: number, textes: Record<string, string>, budget: { code: string; libelle: string; budget: number; decaissement: number; engagement: number }[]) {
  const sN = soldes(ecritures.filter((e) => annee(e) === an));
  const sN1 = soldes(ecritures.filter((e) => annee(e) === an - 1));
  return NOTES_SYCEBNL.map((d) => {
    const base = { numero: d.numero, titre: d.titre, type: d.type };
    if (d.type === "TEXTE") return { ...base, texte: textes[d.numero] ?? d.texteDefaut ?? "", modifie: d.numero in textes, sansObjet: false };
    if (d.type === "COMPTES") { const r = noteComptes(d, sN, sN1); return { ...base, sens: d.sens, ...r, sansObjet: r.lignes.length === 0 }; }
    if (d.type === "IMMOBILISATIONS") { const r = noteImmobilisations(d, ecritures, an); return { ...base, ...r, sansObjet: r.lignes.length === 0 }; }
    if (d.type === "INDICATEURS") return { ...base, indicateurs: indicateurs(sN), sansObjet: false };
    const lignes = budget.map((b) => { const realisation = b.decaissement + b.engagement; return { ...b, realisation, disponible: b.budget - realisation, taux: b.budget ? Math.round((realisation / b.budget) * 1000) / 10 : 0 }; });
    return { ...base, budget: lignes, sansObjet: lignes.length === 0 };
  });
}
