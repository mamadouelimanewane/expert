// Classeur Excel de la liasse SMT de Côte d'Ivoire : reproduit l'ordre, les références et les libellés de l'imprimé de la DGI.
import * as XLSX from "xlsx";
import { bilanCI, codeFormeJuridique, compteResultatCI, detailChargesCI, type SoldeCompte } from "./ci-smt";

export type IdentiteCI = {
  raisonSociale: string; sigle?: string; adresse: string; ncc: string; rccm: string; formeJuridique: string;
  debut: Date; fin: Date; finPrecedent: Date | null; dureeMois: number; activite?: string;
};
export type ImmoCI = { compte: string; designation: string; miseEnService: Date | null; taux: number | null; brut: number; amortOuverture: number; dotation: number; sortie: boolean; prixCession: number | null };
export type EmpruntCI = { preteur: string; ouverture: number; remboursements: number; nouveaux: number; cloture: number };

const date = (d: Date | null) => (d ? d.toISOString().slice(0, 10).split("-").reverse().join("/") : "");
const v = (n: number) => (n ? n : null);

export function classeurSmtCI(d: { id: IdentiteCI; balance: SoldeCompte[]; ouverture: SoldeCompte[]; immobilisations: ImmoCI[]; emprunts: EmpruntCI[] }) {
  const b = bilanCI(d.balance), o = bilanCI(d.ouverture);
  const cr = compteResultatCI(d.balance, b, o);
  const det = detailChargesCI(d.balance);
  const entete = (titre: string, page: string): (string | number | null)[][] => [
    [page], [titre], [],
    ["Identification de l'entreprise :", d.id.raisonSociale, null, "Sigle usuel :", d.id.sigle ?? ""],
    ["Adresse :", d.id.adresse],
    ["N° d'identification fiscale :", d.id.ncc, null, "Exercice clos le :", date(d.id.fin), "Durée (en mois) :", d.id.dureeMois],
    [],
  ];
  const wb = XLSX.utils.book_new();
  const feuille = (nom: string, lignes: (string | number | null)[][], largeurs: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(lignes);
    ws["!cols"] = largeurs.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, nom);
  };
  const forme = codeFormeJuridique(d.id.formeJuridique);

  feuille("Page de garde", [
    ["REPUBLIQUE DE COTE D'IVOIRE"], ["MINISTERE DU BUDGET ET DU PORTEFEUILLE DE L'ETAT"], ["DIRECTION GENERALE DES IMPOTS"], [],
    ["CENTRE DES IMPOTS DE :", ""], [],
    ["ETATS FINANCIERS NORMALISES DU SYSTEME COMPTABLE OUEST AFRICAIN (SYSCOA)"], ["EXERCICE CLOS LE :", date(d.id.fin)], [],
    ["DESIGNATION DE L'ENTREPRISE"], ["NOM ET PRENOMS DE L'EXPLOITANT :", d.id.raisonSociale], ["NOM COMMERCIAL :", ""], ["SIGLE USUEL :", d.id.sigle ?? ""],
    ["ADRESSE COMPLETE :", d.id.adresse], ["N° D'IDENTIFICATION FISCALE :", d.id.ncc], [],
    ["SYSTEME MINIMAL DE TRESORERIE"], [],
    ["Documents déposés", "", "Réservé à la Direction Générale des Impôts"],
    ["Fiche d'identification et renseignements divers", "X", "Date de dépôt"], ["Compte de résultat", "X"], ["Bilan", "X", "Nom de l'agent de la DGI ayant réceptionné le dépôt"],
    ["Nombre de pages déposées :", ""], ["Nombre d'exemplaires déposés :", "", "Signature de l'agent et cachet du service"],
  ], [52, 20, 50]);

  feuille("FIRD", [
    ...entete("FICHE D'IDENTIFICATION ET RENSEIGNEMENTS DIVERS", "- 5 - FIRD"),
    ["ZA", "EXERCICE COMPTABLE : DU", date(d.id.debut), "AU", date(d.id.fin)],
    ["ZB", "DATE D'ARRETE EFFECTIF DES COMPTES", date(d.id.fin)],
    ["ZC", "EXERCICE PRECEDENT CLOS LE :", d.id.finPrecedent ? date(d.id.finPrecedent) : "", "DUREE EXERCICE PRECEDENT EN MOIS :", d.id.finPrecedent ? 12 : null],
    ["ZD", "Greffe / N° Registre du commerce / N° répertoire des entreprises", d.id.rccm],
    ["ZE", "N° de caisse sociale / N° Code Importateur / Code activité principale", ""],
    ["ZF", "N° de téléphone / N° de télécopie / Code / Boîte postale / Ville", ""],
    ["ZG", "Adresse géographique complète (Immeuble, rue, quartier, ville, pays)", d.id.adresse],
    ["ZH", "Désignation précise de l'activité principale exercée par l'entreprise", d.id.activite ?? "", "% capac. prod. util.", ""],
    [null, "Nom, adresse et qualité de l'exploitant", ""],
    [null, "Nom, adresse du professionnel du CGA ayant établi les états financiers", ""],
    [null, "Nom et Prénoms du membre de l'Ordre des Experts comptables associé au CGA", ""],
    [null, "Nom du signataire des états financiers", ""], [null, "Qualité du signataire des états financiers", ""], [null, "Date de signature", ""],
    [null, "Domiciliations bancaires : Banque / Numéro de compte", ""], [],
    ["- 6 - FIRD"],
    ["ZI", "Forme juridique (1)", forme ?? ""],
    ["ZJ", "Régime fiscal (1)", ""],
    ["ZK", "Pays du siège social (1)", "03"],
    ["ZL", "Nombre d'établissements dans le pays", ""],
    ["ZM", "Nombre d'établissements hors du pays pour lesquels une comptabilité distincte est tenue", ""],
    ["ZN", "Première année d'exercice dans le pays", ""],
    ["ZO", "Entreprise sous contrôle privé national (cocher)", ""], ["ZP", "Entreprise sous contrôle privé étranger (cocher)", ""], [],
    ["ACTIVITE DE L'ENTREPRISE"], ["Désignation de l'activité (1)", "Code nomenclature d'activité (2)", "Chiffre d'affaires TTC", "% activité dans le CA TTC"],
    [d.id.activite ?? "", "", null, null], ["Divers"], ["TOTAL"],
    ["(1) Lister de manière précise les activités dans l'ordre décroissant du C.A. HT — (2) Se référer aux tables des codes de l'imprimé."],
  ], [8, 70, 22, 34, 14, 16, 10]);

  feuille("Bilan", [
    ...entete("BILAN", "- 7 -"),
    ["Réf.", "Actif", "Montant", "Réf.", "Passif", "Montant", "Calcul de masses", "Montant"],
    [null, "TRÉSORERIE"],
    ["TA", "Caisse", v(b.TA)], ["TP", "Chèques postaux", v(b.TP)],
    ["TB", "Banque", v(b.TB), "TD", "Banque", v(b.TD), "TRÉSORERIE NETTE (+ ou -)", b.masses.tresorerieNette],
    [null, "STOCKS"],
    ["SM", "Stock marchandises", v(b.SM)], ["SP", "Stock Produits", v(b.SP)], ["SE", "En-cours", v(b.SE), null, null, null, "STOCKS (+)", b.masses.stocks],
    [null, "EN-COURS COMMERCIAL"],
    ["CC", "Clients", v(b.CC), "CF", "Fournisseurs", v(b.CF), "EN-COURS COMMERCIAL NET (+ ou -)", b.masses.enCoursCommercialNet],
    [null, "INVESTISSEMENT/FINANCEMENT"],
    ["IM", "Immobilisations", v(b.IM), "FE", "Emprunts", v(b.FE), "Immobilisations + / Emprunts -", b.masses.immobilisationsMoinsEmprunts],
    [null, null, null, "TE", "Total dû :", b.TE, "AVOIR NET FINAL", b.masses.avoirNet],
    [null, null, null, "CA", "Capital (avant Rés.)", b.CA],
    [null, null, null, "CI", "Résultat R + ou -", b.CI],
    ["AZ", "Total actif", b.AZ, "PZ", "Total passif", b.PZ], [],
    ["REF", "VARIATION DE L'AVOIR NET AU COURS DE L'EXERCICE", "Montant"],
    ["AO", "Avoir net à l'ouverture de l'exercice (capital)", o.masses.avoirNet],
    ["AC", "Avoir net à la clôture", b.masses.avoirNet],
    ["EC", "Augmentation (+) Diminution (-)", b.masses.avoirNet - o.masses.avoirNet],
    [null, "Provenant de :"],
    ["CB", "Variation du Capital : Apport net (+) ; Retrait net (-)", b.masses.avoirNet - o.masses.avoirNet - b.CI],
    ["UZ", "Résultat de l'exercice + ou -", b.CI],
  ], [6, 46, 16, 6, 24, 16, 34, 16]);

  feuille("Compte de résultat", [
    ...entete("COMPTE DE RESULTAT", "- 8 -"),
    ["Réf.", "Charges", "Montant", "Réf.", "Produits", "Montant"],
    ["RA", "Achats", v(cr.RA), "MV", "Ventes", v(cr.MV)],
    ["RI", "Transports", v(cr.RI), "TL", "Autres produits", v(cr.TL)],
    ["RK", "Impôts", v(cr.RK)], ["RL", "Autres charges", v(cr.RL)], ["RP", "Charges de personnel", v(cr.RP)],
    ["SF", "Charges financières", v(cr.SF)], ["RS", "Charges calculées d'amortissements", v(cr.RS)],
    ["RD", "Variation de stock (pris sur stock)", v(cr.RD), "RF", "Variation de stock (mise en stock)", v(cr.RF)],
    ["RE", "Variation en-cours commercial (en -)", v(cr.RE), "RG", "Variation en-cours commercial (en +)", v(cr.RG)],
    ["TC", "Total", cr.TC, "TZ", "Total", cr.TZ],
    ["UZ", "Résultat : Perte", v(cr.perte), "UZ", "Bénéfice", v(cr.benefice)],
  ], [6, 40, 16, 6, 40, 16]);

  const immos = d.immobilisations.map((i) => [i.compte, i.sortie ? "Elément sorti" : "", i.designation, date(i.miseEnService), i.taux, i.brut, i.amortOuverture, i.dotation, i.amortOuverture + i.dotation, i.sortie ? i.amortOuverture + i.dotation : null, i.sortie ? 0 : i.amortOuverture + i.dotation, i.sortie ? 0 : i.brut - i.amortOuverture - i.dotation, i.prixCession, i.sortie && i.prixCession != null ? i.prixCession - (i.brut - i.amortOuverture - i.dotation) : null]);
  const somme = (k: number) => immos.reduce((s, l) => s + (Number(l[k]) || 0), 0);
  feuille("Tableau 2 Immobilisations", [
    ...entete("TABLEAU 2 INVENTAIRE DES IMMOBILISATIONS", "- 11 -"),
    ["N° compte", "Situations et mouvements", "Désignation des immobilisations", "Date de mise en service", "Taux amortissement %", "Valeur brute des immobilisations amortissables", "Amortissements cumulés à l'ouverture", "Augmentation : dotation de l'exercice", "Total", "Diminution : éléments sortis de l'actif", "Cumul des amortissements à la clôture", "Valeur résiduelle", "Prix de cession", "Plus ou moins value"],
    ...immos,
    ["TOTAL", null, null, null, null, somme(5), somme(6), somme(7), somme(8), somme(9), somme(10), somme(11), somme(12), somme(13)],
  ], [10, 14, 34, 12, 10, 16, 16, 16, 14, 16, 16, 14, 12, 12]);

  feuille("Tableau 3 Emprunts", [
    ...entete("TABLEAU 3 : FINANCEMENT DES EMPRUNTS", "- 12 -"),
    ["Prêteur", "Montant initial", "Solde à nouveau", "Remboursement de l'exercice", "Solde à la clôture"],
    ...d.emprunts.map((e) => [e.preteur, null, e.ouverture, e.remboursements, e.cloture]),
    ["TOTAL", null, d.emprunts.reduce((s, e) => s + e.ouverture, 0), d.emprunts.reduce((s, e) => s + e.remboursements, 0), d.emprunts.reduce((s, e) => s + e.cloture, 0)],
  ], [40, 16, 16, 20, 16]);

  feuille("Etat complementaire", [
    ...entete("SYSTEME MINIMAL DE TRESORERIE — ETAT COMPLEMENTAIRE DIRECTION GENERALE DES IMPOTS / COMPTABILITE NATIONALE — DETAIL DES CHARGES EN FCFA", "- 14 à 16 -"),
    ["Compte / Réf.", "Libellé", "Exercice N"],
    ...det.lignes.map((l) => [l.ref, l.libelle, l.montant || (l.total ? 0 : null)]),
    [null, "TOTAL DES CHARGES ORDINAIRES", det.total],
  ], [14, 58, 16]);

  const controles: string[] = [];
  if (b.AZ !== b.PZ) controles.push(`Bilan déséquilibré de ${(b.AZ - b.PZ).toLocaleString("fr-FR")}.`);
  if (Math.abs(b.ecartNonPresente) > 1) controles.push(`${b.ecartNonPresente.toLocaleString("fr-FR")} de comptes que le bilan SMT ne présente pas (autres créances ou dettes, provisions) sont compris dans le capital (CA) : à vérifier.`);
  if (cr.resultat !== b.CI) controles.push(`Résultat du compte de résultat (${cr.resultat.toLocaleString("fr-FR")}) différent du résultat du bilan (${b.CI.toLocaleString("fr-FR")}).`);
  if (Math.abs(det.nonVentile) > 1) controles.push(`${det.nonVentile.toLocaleString("fr-FR")} de charges sur des comptes absents de l'état complémentaire.`);
  if (!d.ouverture.length) controles.push("Aucun à-nouveau : avoir net, clients et fournisseurs d'ouverture pris à zéro (premier exercice ?).");
  feuille("Controles", [["Contrôles de cohérence (Cabinet 360)"], ...(controles.length ? controles : ["Aucune anomalie détectée."]).map((c) => [c]), [],
    ["À compléter par le cabinet : centre des impôts, régime fiscal, codes activité, téléphone, signataires, tableau 1 (inventaire des stocks), tableau 4 (effectifs)."],
    ["Correspondances entre comptes et rubriques par défaut, à faire valider par un praticien de Côte d'Ivoire."]], [120]);

  return { fichier: Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as ArrayBuffer), controles, bilan: b, compteResultat: cr };
}
