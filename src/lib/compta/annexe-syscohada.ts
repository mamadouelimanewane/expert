// ─────────────────────────────────────────────────────────────────────────────
// Notes annexes SYSCOHADA révisé (système normal) et tableau de variation des
// capitaux propres, calculés depuis les écritures validées.
//
// Numérotation et contenu des notes : repris de l'Acte uniforme relatif au droit
// comptable et à l'information financière (AUDCIF, 2017) tels que compris par
// l'éditeur — à valider par l'expert-comptable signataire, comme tout modèle d'état.
// Les notes « déclaratives » (méthodes, effectifs, événements postérieurs…) ne se
// déduisent pas des écritures : le cabinet les rédige, elles sont conservées par
// exercice.
// ─────────────────────────────────────────────────────────────────────────────

export type LigneAnnexe = { compte: string; debit: number; credit: number; an?: boolean };
type Sens = "D" | "C";
type Filtre = "tous" | "debiteurs" | "crediteurs";
type DefLigne = { libelle: string; comptes: string[]; sens: Sens; filtre?: Filtre; exclure?: string[] };
type DefNote = { numero: string; titre: string; lignes: DefLigne[]; commentaire?: string };

export type LigneNote = { libelle: string; n: number; n1: number | null; variation: number | null };
export type NoteCalculee = { numero: string; titre: string; type: "calculee"; lignes: LigneNote[]; total: LigneNote; commentaire?: string };
export type NoteDeclarative = { numero: string; titre: string; type: "declarative"; aide: string };
export type NoteTableau = { numero: string; titre: string; type: "tableau"; colonnes: string[]; lignes: { libelle: string; valeurs: number[] }[]; commentaire?: string };
export type Note = NoteCalculee | NoteDeclarative | NoteTableau;

const r = (n: number) => Math.round(n * 100) / 100;
const commence = (compte: string, prefixes: string[]) => prefixes.some((p) => compte.startsWith(p));

/** Solde d'une famille de comptes, compte par compte (un compte client débiteur et un compte client créditeur ne se compensent pas). */
export function soldeFamille(lignes: LigneAnnexe[], d: DefLigne): number {
  const parCompte = new Map<string, number>();
  for (const l of lignes) {
    if (!commence(l.compte, d.comptes) || (d.exclure && commence(l.compte, d.exclure))) continue;
    parCompte.set(l.compte, (parCompte.get(l.compte) ?? 0) + l.debit - l.credit);
  }
  let total = 0;
  for (const s of parCompte.values()) {
    if (d.filtre === "debiteurs" && s <= 0) continue;
    if (d.filtre === "crediteurs" && s >= 0) continue;
    total += d.sens === "D" ? s : -s;
  }
  return r(total);
}

const L = (libelle: string, comptes: string[], sens: Sens, filtre?: Filtre, exclure?: string[]): DefLigne => ({ libelle, comptes, sens, filtre, exclure });

/** Notes calculables depuis la balance (bilan en fin d'exercice, gestion sur les mouvements de l'exercice). */
export const NOTES_CALCULEES: DefNote[] = [
  { numero: "4", titre: "Immobilisations financières", lignes: [L("Titres de participation", ["26"], "D"), L("Prêts et créances", ["271", "272", "273", "274"], "D"), L("Dépôts et cautionnements versés", ["275"], "D"), L("Autres immobilisations financières", ["276", "277", "278"], "D"), L("Dépréciations", ["296", "297"], "D")] },
  { numero: "5", titre: "Actif circulant HAO", lignes: [L("Créances sur cessions d'immobilisations", ["485"], "D"), L("Autres créances HAO", ["488"], "D"), L("Dépréciations", ["498"], "D")] },
  { numero: "6", titre: "Stocks et encours", lignes: [L("Marchandises", ["31"], "D"), L("Matières premières et fournitures liées", ["32"], "D"), L("Autres approvisionnements", ["33"], "D"), L("Produits en cours", ["34"], "D"), L("Services en cours", ["35"], "D"), L("Produits finis", ["36"], "D"), L("Produits intermédiaires et résiduels", ["37"], "D"), L("Stocks en cours de route, en consignation", ["38"], "D"), L("Dépréciations des stocks", ["39"], "D")] },
  { numero: "7", titre: "Clients", lignes: [L("Clients", ["411"], "D", "debiteurs"), L("Clients, effets à recevoir", ["412"], "D", "debiteurs"), L("Créances sur cessions courantes", ["414"], "D", "debiteurs"), L("Clients douteux ou litigieux", ["416"], "D", "debiteurs"), L("Clients, produits à recevoir", ["418"], "D", "debiteurs"), L("Dépréciations des créances clients", ["491"], "D")] },
  { numero: "8", titre: "Autres créances", lignes: [L("Fournisseurs débiteurs, avances versées", ["409"], "D", "debiteurs"), L("Personnel", ["42"], "D", "debiteurs"), L("Organismes sociaux", ["43"], "D", "debiteurs"), L("État et collectivités publiques", ["44"], "D", "debiteurs"), L("Organismes internationaux", ["45"], "D", "debiteurs"), L("Associés et groupe", ["46"], "D", "debiteurs"), L("Débiteurs divers", ["47"], "D", "debiteurs", ["476", "478", "479"]), L("Charges constatées d'avance", ["476"], "D"), L("Dépréciations des autres créances", ["492", "493", "494", "495", "496", "497"], "D")] },
  { numero: "9", titre: "Titres de placement", lignes: [L("Titres de placement", ["50"], "D"), L("Dépréciations", ["590"], "D")] },
  { numero: "10", titre: "Valeurs à encaisser", lignes: [L("Effets et chèques à encaisser", ["51"], "D", "debiteurs")] },
  { numero: "11", titre: "Disponibilités", lignes: [L("Banques", ["52"], "D", "debiteurs"), L("Établissements financiers", ["53"], "D", "debiteurs"), L("Instruments de trésorerie", ["54"], "D", "debiteurs"), L("Instruments de monnaie électronique", ["55"], "D", "debiteurs"), L("Caisse", ["57"], "D", "debiteurs"), L("Régies d'avances et virements internes", ["58"], "D", "debiteurs")] },
  { numero: "12", titre: "Écarts de conversion", lignes: [L("Écarts de conversion actif (pertes latentes)", ["478"], "D"), L("Écarts de conversion passif (gains latents)", ["479"], "C")], commentaire: "Les pertes latentes sont couvertes par une provision pour perte de change (compte 194)." },
  { numero: "13", titre: "Capital", lignes: [L("Capital social", ["101", "102", "103", "104"], "C"), L("Actionnaires, capital souscrit non appelé", ["109"], "D")] },
  { numero: "14", titre: "Primes et réserves", lignes: [L("Primes liées au capital", ["105"], "C"), L("Écarts de réévaluation", ["106"], "C"), L("Réserve légale", ["111"], "C"), L("Réserves statutaires ou contractuelles", ["112"], "C"), L("Réserves réglementées", ["113"], "C"), L("Autres réserves", ["118"], "C"), L("Report à nouveau", ["12"], "C")] },
  { numero: "15A", titre: "Subventions d'investissement et provisions réglementées", lignes: [L("Subventions d'investissement", ["14"], "C"), L("Amortissements dérogatoires", ["151"], "C"), L("Autres provisions réglementées", ["152", "153", "154", "155", "156", "157", "158", "159"], "C")] },
  { numero: "16A", titre: "Dettes financières et ressources assimilées", lignes: [L("Emprunts obligataires", ["161"], "C"), L("Emprunts auprès des établissements de crédit", ["162"], "C"), L("Avances reçues de l'État", ["163"], "C"), L("Dépôts et cautionnements reçus", ["165"], "C"), L("Intérêts courus", ["166"], "C"), L("Autres emprunts et dettes", ["164", "167", "168"], "C"), L("Dettes de location-acquisition", ["17"], "C"), L("Dettes liées à des participations", ["18"], "C"), L("Provisions pour risques et charges", ["19"], "C")] },
  { numero: "17", titre: "Fournisseurs d'exploitation", lignes: [L("Fournisseurs", ["401"], "C", "crediteurs"), L("Fournisseurs, effets à payer", ["402"], "C", "crediteurs"), L("Fournisseurs d'investissements", ["481", "482"], "C", "crediteurs"), L("Fournisseurs, factures non parvenues", ["408"], "C", "crediteurs")] },
  { numero: "18", titre: "Dettes fiscales et sociales", lignes: [L("Personnel", ["42"], "C", "crediteurs"), L("Organismes sociaux", ["43"], "C", "crediteurs"), L("État, impôt sur les bénéfices", ["441"], "C", "crediteurs"), L("État, TVA due ou facturée", ["443"], "C", "crediteurs"), L("État, autres impôts et retenues", ["442", "444", "446", "447", "448", "449"], "C", "crediteurs")] },
  { numero: "19", titre: "Autres dettes et provisions pour risques à court terme", lignes: [L("Clients, avances reçues", ["419"], "C", "crediteurs"), L("Organismes internationaux", ["45"], "C", "crediteurs"), L("Associés et groupe", ["46"], "C", "crediteurs"), L("Créditeurs divers", ["47"], "C", "crediteurs", ["477", "478", "479"]), L("Produits constatés d'avance", ["477"], "C"), L("Provisions pour risques à court terme", ["499"], "C")] },
  { numero: "20", titre: "Banques, crédits d'escompte et de trésorerie", lignes: [L("Banques, découverts", ["52"], "C", "crediteurs"), L("Banques, crédits de trésorerie et d'escompte", ["56"], "C")] },
  { numero: "21", titre: "Chiffre d'affaires et autres produits", lignes: [L("Ventes de marchandises", ["701"], "C"), L("Ventes de produits fabriqués", ["702", "703", "704"], "C"), L("Travaux facturés", ["705"], "C"), L("Services vendus", ["706"], "C"), L("Produits accessoires", ["707"], "C"), L("Subventions d'exploitation", ["71"], "C"), L("Production immobilisée", ["72"], "C"), L("Autres produits", ["75"], "C")] },
  { numero: "22", titre: "Achats", lignes: [L("Achats de marchandises", ["601"], "D"), L("Achats de matières premières", ["602"], "D"), L("Autres achats (matières, fournitures, emballages)", ["604", "605", "608"], "D"), L("Variations de stocks", ["603"], "D")] },
  { numero: "23", titre: "Transports", lignes: [L("Transports", ["61"], "D")] },
  { numero: "24", titre: "Services extérieurs", lignes: [L("Sous-traitance générale", ["621"], "D"), L("Locations et charges locatives", ["622"], "D"), L("Redevances de crédit-bail", ["623"], "D"), L("Entretien, réparations et maintenance", ["624"], "D"), L("Primes d'assurance", ["625"], "D"), L("Études, recherches et documentation", ["626"], "D"), L("Publicité et relations publiques", ["627"], "D"), L("Frais de télécommunications", ["628"], "D"), L("Frais bancaires", ["631"], "D"), L("Rémunérations d'intermédiaires et de conseils", ["632"], "D"), L("Autres services extérieurs", ["629", "633", "634", "635", "636", "637", "638"], "D")] },
  { numero: "25", titre: "Impôts et taxes", lignes: [L("Impôts et taxes directs", ["641"], "D"), L("Impôts et taxes indirects", ["645"], "D"), L("Droits d'enregistrement", ["646"], "D"), L("Pénalités et amendes fiscales", ["647"], "D"), L("Autres impôts et taxes", ["648"], "D")] },
  { numero: "26", titre: "Autres charges", lignes: [L("Pertes sur créances clients", ["651"], "D"), L("Quote-part de résultat sur opérations faites en commun", ["652"], "D"), L("Charges provisionnées d'exploitation", ["659"], "D"), L("Autres charges diverses", ["654", "656", "657", "658"], "D")] },
  { numero: "27A", titre: "Charges de personnel", lignes: [L("Rémunérations directes du personnel national", ["661"], "D"), L("Rémunérations du personnel non national", ["662"], "D"), L("Indemnités et avantages divers", ["663"], "D"), L("Charges sociales", ["664"], "D"), L("Rémunérations de l'exploitant individuel", ["666"], "D"), L("Personnel extérieur", ["667"], "D"), L("Autres charges sociales", ["668"], "D")] },
  { numero: "29", titre: "Charges et revenus financiers", lignes: [L("Intérêts des emprunts et dettes", ["671", "672"], "D"), L("Escomptes accordés", ["673"], "D"), L("Pertes de change financières", ["676"], "D"), L("Autres frais financiers", ["674", "675", "677", "678"], "D"), L("Revenus des titres et placements", ["771", "772", "774"], "C"), L("Escomptes obtenus", ["773"], "C"), L("Gains de change financiers", ["776"], "C"), L("Autres revenus financiers", ["775", "777", "778"], "C")], commentaire: "Charges en positif dans les quatre premières lignes, revenus en positif dans les quatre suivantes." },
  { numero: "30", titre: "Autres charges et produits HAO", lignes: [L("Valeurs comptables des cessions d'immobilisations", ["81"], "D"), L("Produits des cessions d'immobilisations", ["82"], "C"), L("Charges HAO", ["83"], "D"), L("Produits HAO", ["84"], "C"), L("Dotations HAO", ["85"], "D"), L("Reprises HAO", ["86"], "C"), L("Participation des travailleurs", ["87"], "D"), L("Subventions d'équilibre", ["88"], "C")] },
  { numero: "32", titre: "Production de l'exercice", lignes: [L("Ventes de produits fabriqués, travaux et services", ["702", "703", "704", "705", "706"], "C"), L("Production stockée (variation)", ["73"], "C"), L("Production immobilisée", ["72"], "C")] },
  { numero: "33", titre: "Achats destinés à la production", lignes: [L("Matières premières", ["602"], "D"), L("Matières et fournitures consommables", ["604"], "D"), L("Autres achats", ["605"], "D"), L("Emballages", ["608"], "D")] },
];

/** Notes que l'expert rédige (ou complète) : rien ne permet de les déduire des écritures. */
export const NOTES_DECLARATIVES: NoteDeclarative[] = [
  { numero: "1", titre: "Dettes garanties par des sûretés réelles", type: "declarative", aide: "Alimentée par le registre des engagements hors bilan (sûretés réelles données) ; complétez au besoin." },
  { numero: "2", titre: "Informations obligatoires", type: "declarative", aide: "Déclaration de conformité au SYSCOHADA révisé, règles et méthodes comptables, dérogations éventuelles." },
  { numero: "3B", titre: "Biens pris en location-acquisition", type: "declarative", aide: "Nature des biens, valeur d'origine, redevances payées et restant à payer." },
  { numero: "3E", titre: "Informations sur les réévaluations", type: "declarative", aide: "Date, méthode et montant des réévaluations (voir aussi les réévaluations du registre des immobilisations)." },
  { numero: "16B", titre: "Engagements de retraite et avantages assimilés", type: "declarative", aide: "Méthode d'évaluation, hypothèses retenues et montant (la provision pour indemnités de fin de carrière est calculée dans l'onglet social)." },
  { numero: "16C", titre: "Actifs et passifs éventuels", type: "declarative", aide: "Litiges non provisionnés, garanties données ou reçues : alimentée par les registres de provisions et d'engagements." },
  { numero: "27B", titre: "Effectifs, masse salariale et personnel extérieur", type: "declarative", aide: "Effectifs par catégorie (nationaux, non nationaux, hommes, femmes) et masse salariale correspondante." },
  { numero: "35", titre: "Informations sociales, environnementales et sociétales", type: "declarative", aide: "Pour les entités qui y sont soumises." },
  { numero: "38", titre: "Événements postérieurs à la clôture", type: "declarative", aide: "Événements survenus entre la clôture et l'arrêté des comptes, et leur incidence." },
  { numero: "39", titre: "Changements de méthodes comptables, d'estimations et corrections d'erreurs", type: "declarative", aide: "Nature, justification et incidence chiffrée." },
];

const variation = (n: number, n1: number | null) => (n1 === null || !n1 ? null : Math.round(((n - n1) / Math.abs(n1)) * 1000) / 10);

export function noteCalculee(def: DefNote, lignesN: LigneAnnexe[], lignesN1: LigneAnnexe[] | null): NoteCalculee {
  const lignes = def.lignes.map((d) => { const n = soldeFamille(lignesN, d); const n1 = lignesN1 ? soldeFamille(lignesN1, d) : null; return { libelle: d.libelle, n, n1, variation: variation(n, n1) }; });
  const tn = r(lignes.reduce((s, x) => s + x.n, 0));
  const tn1 = lignesN1 ? r(lignes.reduce((s, x) => s + (x.n1 ?? 0), 0)) : null;
  return { numero: def.numero, titre: def.titre, type: "calculee", lignes, total: { libelle: "Total", n: tn, n1: tn1, variation: variation(tn, tn1) }, ...(def.commentaire ? { commentaire: def.commentaire } : {}) };
}

/** Mouvements d'une classe d'actif immobilisé : ouverture (à-nouveaux), augmentations, diminutions, clôture. */
function mouvements(lignes: LigneAnnexe[], prefixes: string[], exclure: string[], sens: Sens, familles: [string, string[]][]): NoteTableau["lignes"] {
  return familles.map(([libelle, pref]) => {
    let ouv = 0, aug = 0, dim = 0;
    for (const l of lignes) {
      if (!commence(l.compte, pref) || !commence(l.compte, prefixes) || commence(l.compte, exclure)) continue;
      const s = sens === "D" ? l.debit - l.credit : l.credit - l.debit;
      if (l.an) ouv += s; else if ((sens === "D" ? l.debit : l.credit) > 0) aug += sens === "D" ? l.debit : l.credit; else dim += sens === "D" ? l.credit : l.debit;
    }
    return { libelle, valeurs: [r(ouv), r(aug), r(dim), r(ouv + aug - dim)] };
  });
}

const FAMILLES_IMMO: [string, string[]][] = [
  ["Immobilisations incorporelles", ["21"]], ["Terrains", ["22"]], ["Bâtiments, installations et agencements", ["23"]],
  ["Matériel, mobilier et actifs biologiques", ["24"]], ["Avances et acomptes versés", ["25"]],
];

export type ContexteNotes = { impotExercice?: number | null; resultatFiscal?: number | null; minimumApplique?: boolean; plusMoinsValues?: { libelle: string; prix: number; vnc: number }[]; engagementsSuretes?: { libelle: string; montant: number }[]; historique?: { exercice: number; chiffreAffaires: number; resultat: number }[] };

/** Toutes les notes de l'exercice, dans l'ordre de l'annexe. */
export function notesSyscohada(lignesN: LigneAnnexe[], lignesN1: LigneAnnexe[] | null, ctx: ContexteNotes = {}): Note[] {
  const tableaux: NoteTableau[] = [
    { numero: "3A", titre: "Immobilisations brutes", type: "tableau", colonnes: ["Ouverture", "Augmentations", "Diminutions", "Clôture"], lignes: mouvements(lignesN, ["2"], ["26", "27", "28", "29"], "D", FAMILLES_IMMO) },
    { numero: "3C", titre: "Amortissements des immobilisations", type: "tableau", colonnes: ["Ouverture", "Dotations", "Reprises", "Clôture"], lignes: mouvements(lignesN, ["28"], [], "C", FAMILLES_IMMO.map(([l, p]) => [l, p.map((x) => `28${x.slice(1)}`)])) },
    { numero: "3C bis", titre: "Dépréciations des immobilisations", type: "tableau", colonnes: ["Ouverture", "Dotations", "Reprises", "Clôture"], lignes: mouvements(lignesN, ["29"], ["296", "297"], "C", FAMILLES_IMMO.map(([l, p]) => [l, p.map((x) => `29${x.slice(1)}`)])) },
    { numero: "28", titre: "Provisions et dépréciations inscrites au bilan", type: "tableau", colonnes: ["Ouverture", "Dotations", "Reprises", "Clôture"], lignes: mouvements(lignesN, ["15", "19", "29", "39", "49", "59"], ["151"], "C", [["Provisions réglementées", ["15"]], ["Provisions pour risques et charges", ["19"]], ["Dépréciations des immobilisations", ["29"]], ["Dépréciations des stocks", ["39"]], ["Dépréciations des créances", ["49"]], ["Dépréciations de la trésorerie", ["59"]]]) },
  ];
  if (ctx.plusMoinsValues?.length) tableaux.push({ numero: "3D", titre: "Plus-values et moins-values de cession", type: "tableau", colonnes: ["Prix de cession", "Valeur comptable", "Plus ou moins-value"], lignes: ctx.plusMoinsValues.map((x) => ({ libelle: x.libelle, valeurs: [r(x.prix), r(x.vnc), r(x.prix - x.vnc)] })) });
  if (ctx.historique?.length) tableaux.push({ numero: "31", titre: "Répartition du résultat et éléments caractéristiques des derniers exercices", type: "tableau", colonnes: ["Chiffre d'affaires", "Résultat net"], lignes: ctx.historique.slice(-5).map((h) => ({ libelle: String(h.exercice), valeurs: [r(h.chiffreAffaires), r(h.resultat)] })) });
  // Note 34 : fiche de synthèse des principaux indicateurs, à partir des notes calculées.
  const soldes = (p: string[], sens: Sens) => soldeFamille(lignesN, { libelle: "", comptes: p, sens });
  const ca = soldes(["70"], "C"), va = ca + soldes(["71", "72", "73", "75"], "C") - soldes(["60", "61", "62", "63", "64", "65"], "D");
  const ebe = va - soldes(["66"], "D");
  const resultatNet = soldes(["7", "82", "84", "86", "88"], "C") - soldes(["6", "81", "83", "85", "87", "89"], "D");
  const capitauxPropres = soldes(["10", "11", "12", "13", "14", "15"], "C") + resultatNet;
  tableaux.push({ numero: "34", titre: "Fiche de synthèse des principaux indicateurs financiers", type: "tableau", colonnes: ["Exercice"], lignes: [
    { libelle: "Chiffre d'affaires", valeurs: [r(ca)] }, { libelle: "Valeur ajoutée", valeurs: [r(va)] }, { libelle: "Excédent brut d'exploitation", valeurs: [r(ebe)] },
    { libelle: "Résultat net (avant clôture du compte 13)", valeurs: [r(resultatNet)] }, { libelle: "Capitaux propres (y compris résultat)", valeurs: [r(capitauxPropres)] },
    { libelle: "Taux de valeur ajoutée (%)", valeurs: [ca ? Math.round((va / ca) * 1000) / 10 : 0] }, { libelle: "Taux de marge nette (%)", valeurs: [ca ? Math.round((resultatNet / ca) * 1000) / 10 : 0] },
  ] });
  if (ctx.impotExercice != null) tableaux.push({ numero: "37", titre: "Détermination de l'impôt sur le résultat", type: "tableau", colonnes: ["Montant"], lignes: [
    ...(ctx.resultatFiscal != null ? [{ libelle: "Résultat fiscal", valeurs: [r(ctx.resultatFiscal)] }] : []),
    { libelle: ctx.minimumApplique ? "Impôt minimum forfaitaire retenu" : "Impôt sur les bénéfices", valeurs: [r(ctx.impotExercice)] },
    { libelle: "Impôt comptabilisé (comptes 89)", valeurs: [soldes(["89"], "D")] },
  ] });

  const calc = NOTES_CALCULEES.map((d) => noteCalculee(d, lignesN, lignesN1));
  const tout: Note[] = [...NOTES_DECLARATIVES, ...tableaux, ...calc];
  const cle = (n: string) => { const m = n.match(/^(\d+)([A-Z]?)(.*)$/); return m ? Number(m[1]) * 100 + (m[2] ? m[2].charCodeAt(0) - 64 : 0) + (m[3] ? 0.5 : 0) : 9999; };
  return tout.sort((a, b) => cle(a.numero) - cle(b.numero));
}

// ── Tableau de variation des capitaux propres ────────────────────────────────

export type LigneCP = LigneAnnexe & { affectation?: boolean };
const POSTES_CP: [string, string[]][] = [
  ["Capital", ["101", "102", "103", "104", "109"]], ["Primes et écarts de réévaluation", ["105", "106"]], ["Réserve légale", ["111"]],
  ["Autres réserves", ["112", "113", "118"]], ["Report à nouveau", ["12"]], ["Résultat en instance d'affectation", ["13"]],
  ["Subventions d'investissement", ["14"]], ["Provisions réglementées", ["15"]],
];

/**
 * Pour chaque poste : ouverture (à-nouveaux), affectation du résultat précédent, autres mouvements, résultat
 * de l'exercice (pour le poste « résultat », calculé depuis les classes 6, 7 et 8 tant que le compte 13 n'est pas soldé), clôture.
 */
export function variationCapitauxPropres(lignes: LigneCP[]) {
  // Résultat de l'exercice = produits − charges des classes 6, 7 et 8 (impôt compris), hors à-nouveaux.
  const resultatExercice = r(lignes.filter((l) => /^[678]/.test(l.compte) && !l.an).reduce((s, l) => s + l.credit - l.debit, 0));
  const postes = POSTES_CP.map(([libelle, pref]) => {
    let ouverture = 0, affectation = 0, autres = 0;
    for (const l of lignes) {
      if (!commence(l.compte, pref)) continue;
      const s = l.credit - l.debit;
      if (l.an) ouverture += s; else if (l.affectation) affectation += s; else autres += s;
    }
    const resultat = libelle.startsWith("Résultat") ? resultatExercice : 0;
    return { libelle, ouverture: r(ouverture), affectation: r(affectation), autres: r(autres), resultat, cloture: r(ouverture + affectation + autres + resultat) };
  });
  const somme = (k: "ouverture" | "affectation" | "autres" | "resultat" | "cloture") => r(postes.reduce((s, p) => s + p[k], 0));
  return { postes, total: { libelle: "Total des capitaux propres", ouverture: somme("ouverture"), affectation: somme("affectation"), autres: somme("autres"), resultat: somme("resultat"), cloture: somme("cloture") }, resultatExercice };
}
