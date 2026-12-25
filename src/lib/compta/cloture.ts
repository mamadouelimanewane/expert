// Fin d'exercice : impôt sur le résultat, provision pour perte de change, liste de contrôle de clôture,
// et affectation du résultat dans l'exercice suivant.
import type { Ligne } from "./journal";
import { COMPTES_PAR_DEFAUT, type ComptesDossier } from "./parametres";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Écriture d'impôt : 891 (ou 895 quand l'impôt minimum s'applique) / 441. */
export function ecritureImpot(montant: number, minimumApplique: boolean, comptes: Partial<ComptesDossier> = {}): Ligne[] {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const m = r2(montant);
  if (!(m > 0)) return [];
  return [{ compte: minimumApplique ? k.impotMinimum : k.impotSocietes, libelle: minimumApplique ? "Impôt minimum forfaitaire de l'exercice" : "Impôt sur les bénéfices de l'exercice", debit: m, credit: 0 }, { compte: k.etatImpotBenefices, libelle: "Impôt sur les bénéfices dû", debit: 0, credit: m }];
}

/** Provision pour perte de change à hauteur des pertes latentes : 697 / 194. */
export function ecritureProvisionChange(pertesLatentes: number, comptes: Partial<ComptesDossier> = {}): Ligne[] {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const m = r2(pertesLatentes);
  return m > 0 ? [{ compte: k.dotationProvisionsFinancieres, libelle: "Provision pour perte de change", debit: m, credit: 0 }, { compte: k.provisionPerteChange, libelle: "Provision pour perte de change", debit: 0, credit: m }] : [];
}

export type EtatEtape = "OK" | "A_FAIRE" | "ALERTE" | "SANS_OBJET";
export type Etape = { code: string; titre: string; etat: EtatEtape; detail: string; onglet?: string };

export function etapesCloture(x: {
  brouillons: number; bloquants: number; alertes: number; relevesNonRapproches: number; immobilisations: number; dotationsFaites: boolean;
  comptesStock: boolean; stocksFaits: boolean; lignesDevise: boolean; ecartsFaits: boolean; paieSansEcriture: number; inventaire: number;
  impotComptabilise: boolean; resultatAvantImpot: number; moisOuverts: number; cloture: boolean;
  cyclesValides?: number; cyclesTotal?: number;
}): Etape[] {
  const e: Etape[] = [
    { code: "BROUILLONS", titre: "Toutes les écritures sont validées", etat: x.brouillons ? "A_FAIRE" : "OK", detail: x.brouillons ? `${x.brouillons} brouillon(s) à valider ou supprimer.` : "Aucun brouillon.", onglet: "Écritures" },
    { code: "REVISION", titre: "Contrôles de révision", etat: x.bloquants ? "A_FAIRE" : x.alertes ? "ALERTE" : "OK", detail: x.bloquants ? `${x.bloquants} anomalie(s) bloquante(s).` : x.alertes ? `${x.alertes} point(s) à revoir.` : "Aucune anomalie.", onglet: "Révision" },
    { code: "BANQUE", titre: "Rapprochements bancaires", etat: x.relevesNonRapproches ? "ALERTE" : "OK", detail: x.relevesNonRapproches ? `${x.relevesNonRapproches} ligne(s) de relevé non rapprochée(s) sur l'exercice.` : "Relevés rapprochés (ou aucun relevé importé).", onglet: "Rapprochement bancaire" },
    { code: "DOTATIONS", titre: "Dotations aux amortissements", etat: !x.immobilisations ? "SANS_OBJET" : x.dotationsFaites ? "OK" : "A_FAIRE", detail: !x.immobilisations ? "Aucune immobilisation au registre." : x.dotationsFaites ? "Dotations générées." : "Générer l'écriture de dotations.", onglet: "Paie, immobilisations & stocks" },
    { code: "STOCKS", titre: "Variation des stocks", etat: !x.comptesStock ? "SANS_OBJET" : x.stocksFaits ? "OK" : "A_FAIRE", detail: !x.comptesStock ? "Pas de stock au bilan." : x.stocksFaits ? "Variation passée." : "Saisir le stock final d'inventaire.", onglet: "Paie, immobilisations & stocks" },
    { code: "PAIE", titre: "Salaires comptabilisés", etat: x.paieSansEcriture ? "A_FAIRE" : "OK", detail: x.paieSansEcriture ? `${x.paieSansEcriture} période(s) de paie validée(s) sans écriture.` : "Paie à jour.", onglet: "Paie, immobilisations & stocks" },
    { code: "INVENTAIRE", titre: "Charges et produits rattachés à l'exercice", etat: x.inventaire ? "OK" : "ALERTE", detail: x.inventaire ? `${x.inventaire} écriture(s) d'inventaire.` : "Aucune écriture d'inventaire : vérifier factures non parvenues, à établir, charges et produits d'avance.", onglet: "Inventaire & extournes" },
    { code: "DEVISES", titre: "Écarts de conversion", etat: !x.lignesDevise ? "SANS_OBJET" : x.ecartsFaits ? "OK" : "A_FAIRE", detail: !x.lignesDevise ? "Aucune créance ou dette en devise." : x.ecartsFaits ? "Écarts constatés." : "Saisir les cours de clôture.", onglet: "Paie, immobilisations & stocks" },
    { code: "IMPOT", titre: "Impôt sur le résultat", etat: x.impotComptabilise ? "OK" : "A_FAIRE", detail: x.impotComptabilise ? "Impôt comptabilisé." : `Résultat avant impôt : ${Math.round(x.resultatAvantImpot).toLocaleString("fr-FR")} FCFA. Calculer et passer l'impôt.`, onglet: "Clôture" },
    { code: "DOSSIER", titre: "Dossier de révision visé", etat: x.cyclesTotal === undefined ? "SANS_OBJET" : x.cyclesValides === x.cyclesTotal ? "OK" : "ALERTE", detail: x.cyclesTotal === undefined ? "" : `${x.cyclesValides ?? 0} cycle(s) validé(s) sur ${x.cyclesTotal}.`, onglet: "Dossier de révision" },
    { code: "PERIODES", titre: "Mois verrouillés", etat: x.moisOuverts ? "ALERTE" : "OK", detail: x.moisOuverts ? `${x.moisOuverts} mois encore ouvert(s) : la clôture les verrouillera.` : "Tous les mois sont verrouillés." },
    { code: "CLOTURE", titre: "Clôture de l'exercice", etat: x.cloture ? "OK" : "A_FAIRE", detail: x.cloture ? "Exercice clôturé, à-nouveaux générés." : "Clôturer une fois les étapes précédentes terminées.", onglet: "Périodes & clôture" },
  ];
  return e;
}

/**
 * Affectation du résultat (décision de l'assemblée), dans l'exercice suivant.
 * Bénéfice : apurement du report à nouveau débiteur, puis dotation à la réserve légale (1/10 du bénéfice diminué
 * des pertes antérieures, jusqu'à ce que la réserve atteigne 1/5 du capital), réserves facultatives, dividendes, report à nouveau.
 * Perte : virée au report à nouveau débiteur.
 */
export function affectationResultat(p: { resultat: number; capital: number; reserveLegale: number; reportDebiteur: number; dividendes?: number; autresReserves?: number; dotationLegaleImposee?: number | null }, comptes: Partial<ComptesDossier> = {}) {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const res = r2(p.resultat);
  if (res < 0) return { lignes: [{ compte: "139000", libelle: "Affectation de la perte", debit: 0, credit: -res }, { compte: k.reportDebiteur, libelle: "Perte reportée", debit: -res, credit: 0 }] as Ligne[], detail: { perte: -res }, erreur: null as string | null };
  if (!res) return { lignes: [] as Ligne[], detail: {}, erreur: "Résultat nul : rien à affecter." };
  const apurement = r2(Math.min(res, Math.max(0, p.reportDebiteur)));
  const base = r2(res - apurement);
  const plafond = r2(Math.max(0, p.capital * 0.2 - p.reserveLegale));
  const legale = p.dotationLegaleImposee != null ? r2(p.dotationLegaleImposee) : r2(Math.min(base * 0.1, plafond));
  const dividendes = r2(p.dividendes ?? 0), reserves = r2(p.autresReserves ?? 0);
  const report = r2(base - legale - dividendes - reserves);
  if (report < -0.005) return { lignes: [] as Ligne[], detail: { base, legale }, erreur: `Affectations supérieures au bénéfice disponible (${base.toLocaleString("fr-FR")}).` };
  const lignes: Ligne[] = [
    { compte: "131000", libelle: "Affectation du bénéfice", debit: res, credit: 0 },
    ...(apurement ? [{ compte: k.reportDebiteur, libelle: "Apurement des pertes antérieures", debit: 0, credit: apurement }] : []),
    ...(legale ? [{ compte: k.reserveLegale, libelle: "Dotation à la réserve légale", debit: 0, credit: legale }] : []),
    ...(reserves ? [{ compte: k.autresReserves, libelle: "Dotation aux réserves", debit: 0, credit: reserves }] : []),
    ...(dividendes ? [{ compte: k.dividendes, libelle: "Dividendes à payer", debit: 0, credit: dividendes }] : []),
    ...(report > 0.005 ? [{ compte: k.reportCrediteur, libelle: "Report à nouveau", debit: 0, credit: report }] : []),
  ];
  return { lignes, detail: { apurement, base, plafondLegal: plafond, legale, reserves, dividendes, report }, erreur: null };
}
