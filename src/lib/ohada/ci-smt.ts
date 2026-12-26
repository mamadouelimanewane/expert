// Côte d'Ivoire : liasse du système minimal de trésorerie (SMT) selon l'imprimé de la DGI (www.dgi.gouv.ci, rubrique Imprimés,
// « Système Minimal de Trésorerie (SMT) ») : page de garde, fiche d'identification (FIRD), bilan en masses, variation de l'avoir net,
// compte de résultat, tableaux 2 et 3, état complémentaire « détail des charges ». L'imprimé n'existe qu'en PDF : l'application
// reproduit sa contexture (références, libellés, ordre) dans un classeur Excel. Fonctions pures.
// Correspondances entre comptes et rubriques par défaut, à faire valider par un praticien de Côte d'Ivoire.

export type SoldeCompte = { numero: string; debit: number; credit: number };
const r = (n: number) => Math.round(n);
const commence = (n: string, p: string[]) => p.some((x) => n.startsWith(x));
/** Solde débiteur (sens D) ou créditeur (sens C) des comptes commençant par l'un des préfixes, hors exclus ; filtre de signe par compte. */
export function solde(b: SoldeCompte[], pref: string[], sens: "D" | "C" = "D", exclus: string[] = [], seulementPositifs = false) {
  let s = 0;
  for (const x of b) {
    if (!commence(x.numero, pref) || commence(x.numero, exclus)) continue;
    const v = sens === "D" ? x.debit - x.credit : x.credit - x.debit;
    if (seulementPositifs && v <= 0) continue;
    s += v;
  }
  return s;
}

/** Bilan SMT de la DGI (masses) à partir des soldes. Le capital (avant résultat) est l'avoir net diminué du résultat. */
export function bilanCI(b: SoldeCompte[]) {
  const TA = r(solde(b, ["57"])), TP = r(solde(b, ["53"])), TB = r(solde(b, ["52", "55"], "D", [], true));
  const TD = r(solde(b, ["52", "55"], "C", [], true) + solde(b, ["56"], "C"));
  const SM = r(solde(b, ["31"])), SE = r(solde(b, ["34", "35"])), SP = r(solde(b, ["32", "33", "36", "37", "38"]));
  const CC = r(solde(b, ["41"], "D", [], true)), CF = r(solde(b, ["40"], "C", [], true));
  const IM = r(solde(b, ["2"], "D", ["28", "29"]) - solde(b, ["28", "29"], "C"));
  const FE = r(solde(b, ["16", "17"], "C"));
  const CI = r(solde(b, ["13"], "C") + solde(b, ["6", "7", "8"], "C"));
  const AZ = TA + TP + TB + SM + SP + SE + CC + IM;
  const TE = TD + CF + FE;
  const avoirNet = AZ - TE;
  const CA = avoirNet - CI;
  // Comptes que le bilan SMT ne présente pas (autres créances et dettes, provisions…) : écart entre le capital déduit et les comptes 10 à 12.
  const capitalComptable = r(solde(b, ["10", "11", "12"], "C"));
  return {
    TA, TP, TB, TD, SM, SP, SE, CC, CF, IM, FE, TE, CA, CI, AZ, PZ: TE + CA + CI,
    masses: { tresorerieNette: TA + TP + TB - TD, stocks: SM + SP + SE, enCoursCommercialNet: CC - CF, immobilisationsMoinsEmprunts: IM - FE, avoirNet },
    ecartNonPresente: CA - capitalComptable,
  };
}
export type BilanCI = ReturnType<typeof bilanCI>;

/**
 * Compte de résultat SMT de la DGI. Les ventes et les achats y sont des encaissements et des décaissements, corrigés par
 * la variation de l'en-cours commercial (clients − fournisseurs) et par la variation de stock : on les déduit des comptes
 * de gestion et de la variation des clients et des fournisseurs, de sorte que le résultat égale le résultat comptable.
 */
export function compteResultatCI(b: SoldeCompte[], cloture: BilanCI, ouverture: BilanCI) {
  const dCC = cloture.CC - ouverture.CC, dCF = cloture.CF - ouverture.CF;
  const MV = r(solde(b, ["70"], "C") - dCC);
  const TL = r(solde(b, ["71", "72", "75", "77", "78", "79", "82", "84", "86", "88"], "C"));
  const RA = r(solde(b, ["60"], "D", ["603"]) - dCF);
  const RI = r(solde(b, ["61"]));
  const RK = r(solde(b, ["64", "89"]));
  const RL = r(solde(b, ["62", "63", "65", "81", "83", "85"]));
  const RP = r(solde(b, ["66"]));
  const SF = r(solde(b, ["67"]));
  const RS = r(solde(b, ["68", "69"]));
  const varStock = r(solde(b, ["603"]) + solde(b, ["73"]));
  const RD = varStock > 0 ? varStock : 0, RF = varStock < 0 ? -varStock : 0;
  const varEnCours = (cloture.CC - cloture.CF) - (ouverture.CC - ouverture.CF);
  const RG = varEnCours > 0 ? r(varEnCours) : 0, RE = varEnCours < 0 ? r(-varEnCours) : 0;
  const TC = RA + RI + RK + RL + RP + SF + RS + RD + RE;
  const TZ = MV + TL + RF + RG;
  const resultat = TZ - TC;
  return { MV, TL, RA, RI, RK, RL, RP, SF, RS, RD, RE, RF, RG, TC, TZ, resultat, perte: resultat < 0 ? -resultat : 0, benefice: resultat > 0 ? resultat : 0 };
}

/** État complémentaire « détail des charges » de l'imprimé : comptes (préfixes) et sous-totaux, dans l'ordre de l'imprimé. */
type LigneDetail = { compte: string; prefixes: string[]; libelle: string } | { total: string; libelle: string };
const L = (compte: string, libelle: string, prefixes?: string[]): LigneDetail => ({ compte, libelle, prefixes: prefixes ?? [compte.replace(/\s/g, "").replace(/0+$/, "")] });
const T = (total: string, libelle: string): LigneDetail => ({ total, libelle });
export const DETAIL_CHARGES_CI: LigneDetail[] = [
  L("601 100", "Achats de marchandises dans l'UEMOA", ["6011", "6012", "6013", "6014", "6015", "6016", "6017", "6018"]), L("601 900", "Rabais, remises et ristournes obtenus"), T("RA", "Achats de marchandises"),
  L("603 100", "Variations des stocks de marchandises"), T("RB", "Variation de stocks"),
  L("602 100", "Achats de matières premières dans l'UEMOA", ["6021", "6022", "6023", "6024", "6025", "6026", "6027", "6028"]), L("602 900", "Rabais, remises et ristournes obtenus"), T("RC", "Achats de matières premières et fournitures liées"),
  L("603 200", "Variation des stocks de matières premières"), T("RD", "Variation de stocks"),
  L("604 100", "Matières consommables"), L("604 200", "Carburants"), L("604 300", "Produits d'entretien"), L("604 400", "Fournitures d'atelier et d'usine"),
  L("604 600", "Fournitures de magasin"), L("604 700", "Fournitures de bureau"), L("604 900", "Rabais, remises et ristournes obtenus"),
  L("605 100", "Eau"), L("605 200", "Electricité"), L("605 300", "Autres énergies"), L("605 400", "Fournitures d'entretien non stockables"), L("605 500", "Fournitures de bureau"),
  L("605 600", "Petit matériel et outillage"), L("605 700", "Etudes et prestation de services"), L("605 800", "Travaux, matériels et équipements"), L("605 900", "Rabais, remises et ristournes obtenus"),
  L("608 100", "Emballages perdus"), L("608 200", "Emballage récupérables non identifiables"), L("608 300", "Emballages à usage mixte"), L("608 900", "Rabais, remises et ristournes obtenus"), T("RE", "Autres achats"),
  L("603 300", "Variation des stocks d'autres approvisionnements"), T("RH", "Variation de stocks"),
  L("611 000", "Transports sur achats"), L("612 000", "Transports sur ventes"), L("613 000", "Transports pour le compte de tiers"), L("614 000", "Transports du personnel"),
  L("616 000", "Transports de plis"), L("618 100", "Voyages et déplacements"), L("618 200", "Transports entre établissements et chantiers"), L("618 300", "Transports administratifs"), T("RI", "Transports"),
  L("621 000", "Sous-traitance", ["621"]), L("622 100", "Location de terrains"), L("622 200", "Location de bâtiments"), L("622 300", "Location de matériels"), L("622 400", "Malis sur emballages"),
  L("622 500", "Locations d'emballages"), L("622 800", "Locations diverses"), L("623", "Crédit-bail"), L("624 100", "Entretien des biens immobiliers"), L("624 200", "Entretien des biens mobiliers"),
  L("624 300", "Maintenance"), L("624 800", "Autres entretiens"), L("625", "Assurances"), L("626 100", "Etudes et recherches"), L("626 500", "Documentation générale"), L("626 600", "Documentation technique"),
  L("627", "Publicité"), L("628 000", "Frais de télécommunication", ["628"]), L("631", "Frais bancaires"), L("632 100", "Commissions sur achats"), L("632 200", "Commissions sur ventes"),
  L("632 300", "Rémunérations des transitaires"), L("632 400", "Honoraires"), L("632 500", "Frais d'actes et de contentieux"), L("632 800", "Divers frais"), L("632 900", "Frais de siège"),
  L("633 000", "Frais de formation du personnel", ["633"]), L("634", "Redevances"), L("635", "Cotisations"), L("637", "Personnel extérieur"), L("638 100", "Frais de recrutement du personnel"),
  L("638 200", "Frais de déménagement"), L("638 300", "Réceptions"), L("638 400", "Missions"), T("RJ", "Services extérieurs"),
  L("641 100", "Impôt foncier"), L("641 200", "Patentes"), L("641 310", "Impôts sur salaires personnel national"), L("641 320", "Impôts sur salaires personnel non national"), L("641 800", "Autres impôts directs"),
  L("645 000", "Impôts indirects", ["645"]), L("646", "Timbres, vignettes"), L("647 000", "Amendes et pénalités", ["647"]), L("648 000", "Autres impôts", ["648"]), T("RK", "Impôts et taxes"),
  L("651", "Pertes diverses"), L("652-653", "Quote-parts de résultats sur opérations faites en commun", ["652", "653"]), L("654 000", "Valeurs comptables de cessions d'immobilisations", ["654"]),
  L("658 100", "Jetons de présence"), L("658 200", "Dons"), L("658 300", "Mécénat"), L("659", "Charges provisionnées"), T("RL", "Autres charges"),
  L("661", "Salaires et avantages du personnel national"), L("662", "Salaires et avantages du personnel non national"), L("663", "Indemnités du personnel"),
  L("664 1", "Charges sociales du personnel national", ["6641"]), L("664 2", "Charges sociales du personnel non national", ["6642"]), L("666", "Rémunération et charges de l'exploitant individuel"),
  L("667", "Personnel extérieur"), L("668", "Frais divers du personnel"), T("RP", "Charges de personnel"),
  L("671-675", "Frais financiers", ["671", "672", "673", "674", "675"]), L("677 000", "Pertes sur cessions titres de placement", ["677"]), L("678 000", "Pertes sur risques financiers", ["678"]),
  L("679 000", "Charges provisionnées financières", ["679"]), T("SA", "Frais financiers"),
  L("676 000", "Pertes de change", ["676"]), T("SC", "Pertes de change"),
  L("681", "Dotations aux amortissements"), L("691", "Dotations aux provisions"), T("RS", "Dotations aux amortissements et provision"),
  L("687", "Dotations aux amortissements à caractère financier"), L("697", "Dotations aux provisions financières"), T("SD", "Dotations aux amortissements et aux provisions"),
];

/** Montants de l'état complémentaire : chaque compte, puis chaque sous-total de ses comptes ; total des charges ordinaires. */
export function detailChargesCI(b: SoldeCompte[]) {
  const lignes: { ref: string; libelle: string; montant: number; total: boolean }[] = [];
  let groupe = 0, total = 0;
  for (const l of DETAIL_CHARGES_CI) {
    if ("total" in l) { lignes.push({ ref: l.total, libelle: l.libelle, montant: r(groupe), total: true }); total += groupe; groupe = 0; continue; }
    const m = solde(b, l.prefixes);
    groupe += m;
    lignes.push({ ref: l.compte, libelle: l.libelle, montant: r(m), total: false });
  }
  const couvert = r(total), charges = r(solde(b, ["6"]));
  return { lignes, total: couvert, nonVentile: charges - couvert };
}

/** Code de forme juridique de la table des codes de l'imprimé (identique à celle du modèle sénégalais). */
export { codeFormeJuridique } from "./smt-dgid";
