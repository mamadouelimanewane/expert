// Liasse au modèle officiel de la DGID (Sénégal, plateforme Sen-ETAFI, système normal) : correspondance entre les
// lignes calculées par l'application et les références et colonnes du classeur officiel. Fonctions pures.
import type { ReportLine } from "./types";
import type { Remplissage, Valeur } from "@/lib/xlsx/remplir-modele";
import { ACTIF_LINES, PASSIF_LINES, RESULTAT_LINES } from "./plan";

export const MODELES_DGID = {
  NORMAL: "https://sen-etafi.dgid.sn/assets/modele/modele_etats_financiers_DGID%20(Nouveau).xlsx",
  SMT: "https://sen-etafi.dgid.sn/assets/modele/Modeles_liasse_fiscale_SMT_SYSCOHADA.xlsx",
  BANQUE: "https://sen-etafi.dgid.sn/assets/modele/ETATS%20FINANCIERS%20BANQUE_etafi%20(MF).XLSX",
  ASSURANCES: "https://sen-etafi.dgid.sn/assets/modele/MODELE%20ETATS%20FINANICERS%20ASSURANCES%20v2_etafi%20(MF).xlsx",
} as const;

/**
 * Références de l'actif du modèle DGID → références calculées par l'application (les deux numérotations diffèrent
 * pour les sous-totaux : DGID AD / AI / AP / AQ / BG ; application AI / AP / AQ / AT / somme BH à BJ).
 */
export const ACTIF_DGID: Record<string, string[]> = {
  AD: ["AI"], AE: ["AE"], AF: ["AF"], AG: ["AG"], AH: ["AH"],
  AI: ["AP"], AJ: ["AJ"], AK: ["AK"], AL: ["AL"], AM: ["AM"], AN: ["AN"], AP: ["AQ"],
  AQ: ["AT"], AR: ["AR"], AS: ["AS"], AZ: ["AZ"],
  BA: ["BA"], BB: ["BB"], BG: ["BH", "BI", "BJ"], BH: ["BH"], BI: ["BI"], BJ: ["BJ"], BK: ["BK"],
  BQ: ["BQ"], BR: ["BR"], BS: ["BS"], BT: ["BT"], BU: ["BU"], BZ: ["BZ"],
};
export const PASSIF_DGID = ["CA", "CB", "CD", "CE", "CF", "CG", "CH", "CJ", "CL", "CM", "CP", "DA", "DB", "DC", "DD", "DF", "DH", "DI", "DJ", "DK", "DM", "DN", "DP", "DQ", "DR", "DT", "DV", "DZ"];
export const RESULTAT_DGID = ["TA", "RA", "RB", "XA", "TB", "TC", "TD", "XB", "TE", "TF", "TG", "TH", "TI", "RC", "RD", "RE", "RF", "RG", "RH", "RI", "RJ", "XC", "RK", "XD", "TJ", "RL", "XE", "TK", "TL", "TM", "RM", "RN", "XF", "XG", "TN", "TO", "RO", "RP", "XH", "RQ", "RS", "XI"];
export const TFT_DGID = ["ZA", "FA", "FB", "FC", "FD", "FE", "ZB", "FF", "FG", "FH", "FI", "FJ", "ZC", "FK", "FL", "FM", "FN", "ZD", "FO", "FP", "FQ", "ZE", "ZF", "ZG", "ZH"];

const r = (n: number) => Math.round(n);
const SENS = new Map([...ACTIF_LINES, ...PASSIF_LINES, ...RESULTAT_LINES].map((l) => [l.code, (l as { sens?: string }).sens]));

export type Identification = { raisonSociale: string; nif: string; rccm: string; adresse: string; debut: Date; fin: Date; finPrecedent: Date | null; dureeMois: number };

/** Valeurs à écrire dans le classeur officiel (système normal). Les charges sont portées en négatif, comme dans le modèle. */
export function remplissageModeleNormal(etats: { actif: ReportLine[]; passif: ReportLine[]; resultat: ReportLine[] }, tft: { n: Record<string, number> | null; n1: Record<string, number> | null }, id: Identification, serie: (d: Date) => number): Remplissage[] {
  const par = (l: ReportLine[]) => new Map(l.map((x) => [x.code, x]));
  const actif = par(etats.actif), passif = par(etats.passif), resultat = par(etats.resultat);
  const somme = (m: Map<string, ReportLine>, codes: string[], k: "brutN" | "amortN" | "netN" | "netN1") => r(codes.reduce((s, c) => s + (m.get(c)?.[k] ?? 0), 0));

  const valeursActif: Record<string, Record<string, Valeur>> = {};
  for (const [dgid, codes] of Object.entries(ACTIF_DGID)) {
    const net = somme(actif, codes, "netN");
    const brut = somme(actif, codes, "brutN"), amort = somme(actif, codes, "amortN");
    valeursActif[dgid] = { D: brut || null, E: amort || null, F: net || null, G: somme(actif, codes, "netN1") || null };
  }
  const valeursPassif: Record<string, Record<string, Valeur>> = {};
  for (const c of PASSIF_DGID) valeursPassif[c] = { K: r(passif.get(c)?.netN ?? 0) || null, L: r(passif.get(c)?.netN1 ?? 0) || null };
  const valeursResultat: Record<string, Record<string, Valeur>> = {};
  for (const c of RESULTAT_DGID) {
    const l = resultat.get(c);
    const signe = !l?.isSIG && SENS.get(c) === "DEBIT" ? -1 : 1;
    valeursResultat[c] = { E: l ? r(signe * l.netN) || null : null, F: l ? r(signe * l.netN1) || null : null };
  }
  const valeursTft: Record<string, Record<string, Valeur>> = {};
  for (const c of TFT_DGID) valeursTft[c] = { E: tft.n ? r(tft.n[c] ?? 0) : null, F: tft.n1 ? r(tft.n1[c] ?? 0) : null };

  return [
    { feuille: "Page de garde", cellules: { M27: serie(id.fin), L35: id.raisonSociale, J46: id.adresse || null, N51: id.nif || null } },
    { feuille: "Fiche de renseignement R1", cellules: { AH10: id.dureeMois, Y13: serie(id.debut), AH13: serie(id.fin), ...(id.finPrecedent ? { Q20: serie(id.finPrecedent) } : {}), ...(id.rccm ? { I24: id.rccm } : {}) } },
    { feuille: "BILAN PAYSAGE", parCode: { colonneCode: "A", valeurs: valeursActif } },
    { feuille: "BILAN PAYSAGE", parCode: { colonneCode: "H", valeurs: valeursPassif } },
    { feuille: "COMPTE DE RESULTAT", parCode: { colonneCode: "A", valeurs: valeursResultat } },
    { feuille: "FLUX DE TRESORERIE", parCode: { colonneCode: "A", valeurs: valeursTft } },
  ];
}
