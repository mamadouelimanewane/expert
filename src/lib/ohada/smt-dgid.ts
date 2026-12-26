// Liasse du système minimal de trésorerie (SMT) au modèle officiel de la DGID (plateforme Sen-ETAFI) :
// identification, bilan SMT, compte de résultat SMT et état des créances et des dettes. Fonctions pures.
// Correspondances par défaut entre comptes et rubriques, à faire valider par un praticien.
import type { Remplissage, Valeur } from "@/lib/xlsx/remplir-modele";
import type { Identification } from "./modele-dgid";

export type SoldeCompte = { numero: string; debit: number; credit: number };
/** Montants de l'état des recettes et des dépenses (src/lib/compta/smt.ts), par code de rubrique. */
export type RubriquesSMT = Record<string, number>;
export type SoldeTiers = { nom: string; debut: number; fin: number };

const r = (n: number) => Math.round(n);
const commence = (n: string, p: string[]) => p.some((x) => n.startsWith(x));
const somme = (b: SoldeCompte[], pref: string[], exclus: string[] = [], sens: "D" | "C" = "D", filtre?: (s: number) => boolean) =>
  b.reduce((s, x) => {
    if (!commence(x.numero, pref) || commence(x.numero, exclus)) return s;
    const v = sens === "D" ? x.debit - x.credit : x.credit - x.debit;
    return filtre && !filtre(v) ? s : s + v;
  }, 0);

/** Bilan SMT d'une balance (soldes par compte). Le résultat est celui des comptes de gestion s'ils ne sont pas encore soldés. */
export function bilanSMT(b: SoldeCompte[]) {
  const immoBrut = somme(b, ["2"], ["28", "29"]), immoAmort = somme(b, ["28", "29"], [], "C");
  const stocksBrut = somme(b, ["3"], ["39"]), stocksDep = somme(b, ["39"], [], "C");
  const clientsBrut = somme(b, ["4"], ["49"], "D", (v) => v > 0), clientsDep = somme(b, ["49"], [], "C");
  const caisse = somme(b, ["57"]), banque = somme(b, ["5"], ["57", "59"]);
  const exploitant = somme(b, ["10", "11", "12", "14", "15", "19"], [], "C");
  const resultat = somme(b, ["13"], [], "C") + somme(b, ["6", "7", "8"], [], "C");
  const emprunt = somme(b, ["16", "17", "18"], [], "C");
  const fournisseurs = somme(b, ["4"], ["49"], "C", (v) => v > 0);
  const actif = {
    immobilisations: { brut: r(immoBrut), amort: r(immoAmort), net: r(immoBrut - immoAmort) },
    stocks: { brut: r(stocksBrut), amort: r(stocksDep), net: r(stocksBrut - stocksDep) },
    clients: { brut: r(clientsBrut), amort: r(clientsDep), net: r(clientsBrut - clientsDep) },
    caisse: r(caisse), banque: r(banque),
  };
  const totalActif = actif.immobilisations.net + actif.stocks.net + actif.clients.net + actif.caisse + actif.banque;
  const passif = { exploitant: r(exploitant), resultat: r(resultat), emprunt: r(emprunt), fournisseurs: r(fournisseurs) };
  const totalPassif = passif.exploitant + passif.resultat + passif.emprunt + passif.fournisseurs;
  return { actif, totalActif, passif, totalPassif, creances41: r(somme(b, ["41"])), dettes40: r(somme(b, ["40"], [], "C")), dotations: r(somme(b, ["68", "69"])), impot: r(somme(b, ["89"])) };
}

/** Lignes du compte de résultat SMT : rubriques de l'application regroupées selon les lignes du modèle. */
export const LIGNES_CR_SMT: { ligne: number; libelle: string; rubriques: string[] }[] = [
  { ligne: 13, libelle: "Recettes sur ventes", rubriques: ["VENTES_MARCH", "VENTES_PROD", "SERVICES"] },
  { ligne: 14, libelle: "Autres recettes sur", rubriques: ["AUTRES_REC"] },
  { ligne: 16, libelle: "Dépenses sur achats", rubriques: ["ACHATS_MARCH", "ACHATS_MAT"] },
  { ligne: 17, libelle: "Dépenses sur loyers", rubriques: ["LOYERS"] },
  { ligne: 18, libelle: "Dépenses sur salaires", rubriques: ["SALAIRES"] },
  { ligne: 19, libelle: "Dépenses sur impôts", rubriques: ["IMPOTS"] },
  { ligne: 20, libelle: "Charges d'intérêts", rubriques: ["FRAIS_FIN"] },
  { ligne: 21, libelle: "Autres dépenses sur", rubriques: ["EAU_ENERGIE", "TRANSPORT", "TELECOM", "AUTRES_SERV", "AUTRES_DEP"] },
];

/** Compte de résultat SMT : recettes et dépenses d'exploitation encaissées ou payées, corrigées des variations de stocks, de créances et de dettes. */
export function compteResultatSMT(rub: RubriquesSMT, b: ReturnType<typeof bilanSMT>, precedent: ReturnType<typeof bilanSMT> | null) {
  const v = (codes: string[]) => r(codes.reduce((s, c) => s + (rub[c] ?? 0), 0));
  const l = Object.fromEntries(LIGNES_CR_SMT.map((x) => [x.ligne, v(x.rubriques)])) as Record<number, number>;
  const recettes = l[13] + l[14];
  const depenses = l[16] + l[17] + l[18] + l[19] + l[20] + l[21];
  const varStocks = precedent ? b.actif.stocks.brut - precedent.actif.stocks.brut : 0;
  const varCreances = precedent ? b.creances41 - precedent.creances41 : 0;
  const varDettes = precedent ? b.dettes40 - precedent.dettes40 : 0;
  const charges = depenses - varStocks - varCreances + varDettes + b.dotations + b.impot;
  return { l, recettes, depenses, solde: recettes - depenses, varStocks, varCreances, varDettes, dotations: b.dotations, impot: b.impot, charges, resultat: recettes - charges };
}

const nul = (n: number): Valeur => (n ? n : null);
/** Codes de forme juridique de la table des codes du modèle SMT. */
export function codeFormeJuridique(forme: string): string | null {
  const f = forme.toUpperCase();
  if (/\bSARL|SURL|RESPONSABILIT/.test(f)) return "02";
  if (/\bSAS\b|SIMPLIFI/.test(f)) return "08";
  if (/\bSA\b|ANONYME/.test(f)) return "01";
  if (/\bSCS\b|COMMANDITE/.test(f)) return "03";
  if (/\bSNC\b|NOM COLLECTIF/.test(f)) return "04";
  if (/PARTICIPATION/.test(f)) return "05";
  if (/\bGIE\b|INT[EÉ]R[EÊ]T [EÉ]CONOMIQUE/.test(f)) return "06";
  if (/ASSOCIATION/.test(f)) return "07";
  return f.trim() ? "08" : null;
}

/** Les cinq créances (ou dettes) les plus fortes, puis une ligne « Autres » : le modèle prévoit six lignes. */
function lignesTiers(t: SoldeTiers[], premiere: number) {
  const tries = t.filter((x) => r(x.fin) || r(x.debut)).sort((a, b) => Math.abs(b.fin) - Math.abs(a.fin));
  const garde = tries.length > 6 ? tries.slice(0, 5) : tries;
  const reste = tries.length > 6 ? tries.slice(5) : [];
  const lignes = [...garde, ...(reste.length ? [{ nom: `Autres (${reste.length})`, debut: reste.reduce((s, x) => s + x.debut, 0), fin: reste.reduce((s, x) => s + x.fin, 0) }] : [])];
  const c: Record<string, Valeur> = {};
  lignes.forEach((x, i) => {
    const ligne = premiere + i;
    c[`B${ligne}`] = x.nom; c[`C${ligne}`] = r(x.fin); c[`D${ligne}`] = r(x.debut);
    c[`E${ligne}`] = r(x.debut) ? Math.round(((x.fin - x.debut) / Math.abs(x.debut)) * 1000) / 10 : null;
  });
  return { c, totalFin: r(tries.reduce((s, x) => s + x.fin, 0)), totalDebut: r(tries.reduce((s, x) => s + x.debut, 0)) };
}

export type DonneesSMT = {
  id: Identification & { formeJuridique: string };
  balance: SoldeCompte[]; balanceN1: SoldeCompte[] | null;
  /** Soldes d'ouverture (à-nouveaux de l'exercice) : base des variations de stocks, de créances et de dettes. */
  ouverture: SoldeCompte[];
  rubriques: RubriquesSMT; rubriquesN1: RubriquesSMT | null;
  creances: SoldeTiers[]; dettes: SoldeTiers[];
};

/** Valeurs à écrire dans le classeur officiel SMT, et les écarts à signaler. */
export function remplissageModeleSMT(d: DonneesSMT, serie: (x: Date) => number): { remplissages: Remplissage[]; alertes: string[] } {
  const b = bilanSMT(d.balance), b1 = d.balanceN1 ? bilanSMT(d.balanceN1) : null;
  const cr = compteResultatSMT(d.rubriques, b, bilanSMT(d.ouverture));
  const cr1 = d.rubriquesN1 && b1 ? compteResultatSMT(d.rubriquesN1, b1, null) : null;
  const alertes: string[] = [];
  if (Math.abs(b.totalActif - b.totalPassif) > 1) alertes.push(`bilan SMT déséquilibré de ${(b.totalActif - b.totalPassif).toLocaleString("fr-FR")}`);
  if (Math.abs(cr.resultat - b.passif.resultat) > 1) alertes.push(`résultat du compte de résultat SMT (${cr.resultat.toLocaleString("fr-FR")}) différent du résultat comptable (${b.passif.resultat.toLocaleString("fr-FR")}) : mouvements hors rubriques ou variations à vérifier`);
  if (!d.ouverture.length) alertes.push("aucun à-nouveau sur l'exercice : stocks, créances et dettes d'ouverture pris à zéro (premier exercice ?)");

  const nom = d.id.raisonSociale, clos = serie(d.id.fin);
  const entete = (cDesig: string, cNum: string, cClos: string, cDuree: string): Record<string, Valeur> => ({ [cDesig]: nom, [cNum]: d.id.nif || null, [cClos]: clos, [cDuree]: d.id.dureeMois });
  const forme = codeFormeJuridique(d.id.formeJuridique);

  const bilan: Record<string, Valeur> = {
    ...entete("B4", "B5", "I5", "I6"),
    C12: nul(b.actif.immobilisations.brut), D12: nul(b.actif.immobilisations.amort), E12: nul(b.actif.immobilisations.net), F12: b1 ? nul(b1.actif.immobilisations.net) : null,
    C14: nul(b.actif.stocks.brut), D14: nul(b.actif.stocks.amort), E14: nul(b.actif.stocks.net), F14: b1 ? nul(b1.actif.stocks.net) : null,
    C16: nul(b.actif.clients.brut), D16: nul(b.actif.clients.amort), E16: nul(b.actif.clients.net), F16: b1 ? nul(b1.actif.clients.net) : null,
    C17: nul(b.actif.caisse), E17: nul(b.actif.caisse), F17: b1 ? nul(b1.actif.caisse) : null,
    C18: nul(b.actif.banque), E18: nul(b.actif.banque), F18: b1 ? nul(b1.actif.banque) : null,
    E22: b.totalActif, F22: b1 ? b1.totalActif : null,
  };
  const bilanPassif: Record<string, Valeur> = {
    J12: nul(b.passif.exploitant), K12: b1 ? nul(b1.passif.exploitant) : null,
    J14: nul(b.passif.resultat), K14: b1 ? nul(b1.passif.resultat) : null,
    J16: nul(b.passif.emprunt), K16: b1 ? nul(b1.passif.emprunt) : null,
    J18: nul(b.passif.fournisseurs), K18: b1 ? nul(b1.passif.fournisseurs) : null,
    J22: b.totalPassif, K22: b1 ? b1.totalPassif : null,
  };
  const ligneCR = (c: ReturnType<typeof compteResultatSMT>, col: string): Record<string, Valeur> => ({
    ...Object.fromEntries(LIGNES_CR_SMT.map((x) => [`${col}${x.ligne}`, nul(c.l[x.ligne])])),
    [`${col}15`]: c.recettes, [`${col}23`]: c.depenses, [`${col}24`]: c.solde,
    [`${col}26`]: nul(c.varStocks), [`${col}27`]: nul(c.varCreances), [`${col}28`]: nul(c.varDettes),
    [`${col}29`]: nul(c.dotations), [`${col}30`]: nul(c.impot), [`${col}31`]: c.charges, [`${col}32`]: c.resultat,
  });
  const compte: Record<string, Valeur> = { ...entete("B5", "B6", "D6", "D7"), ...ligneCR(cr, "C"), ...(cr1 ? ligneCR(cr1, "D") : {}) };
  const cli = lignesTiers(d.creances, 10), fou = lignesTiers(d.dettes, 19);
  const tiers: Record<string, Valeur> = { ...cli.c, C16: cli.totalFin, D16: cli.totalDebut, ...fou.c, C25: fou.totalFin, D25: fou.totalDebut };

  return {
    alertes,
    remplissages: [
      { feuille: "IDENTIFICATION", cellules: { B6: nom, B7: d.id.adresse || null, B11: d.id.rccm || null, B12: d.id.nif || null, B15: serie(d.id.debut), B16: clos, B18: d.id.dureeMois } },
      { feuille: "FICHE DE DEPOT", cellules: { M25: clos, L33: nom, J44: d.id.adresse || null, N49: d.id.nif || null } },
      { feuille: "FICHE DE RENSEIGNEMENT R1", cellules: {
        AH9: d.id.dureeMois, Y12: serie(d.id.debut), AH12: clos, Q19: d.id.finPrecedent ? serie(d.id.finPrecedent) : "aucun",
        AD6: null, I25: d.id.rccm || null, D33: nom, D41: d.id.adresse || null,
        // Cases d'exemple du modèle (certification, approbation) : laissées à cocher par le cabinet.
        S63: null, AK63: null,
      } },
      { feuille: "ACTIVITES DE L'ENTREPRISE R2", cellules: {
        F9: forme ? forme[0] : null, G9: forme ? forme[1] : null, F11: null, F13: "0", G13: "7",
        L28: nul(cr.l[13] + cr.l[14]),
      } },
      // Lignes d'exemple du modèle (dirigeants fictifs) effacées : à saisir par le cabinet.
      { feuille: "FICHE DIRIGEANTS", cellules: { A15: null, C15: null, E15: null, G15: null, H15: null, C16: null, G16: null } },
      { feuille: "BILAN SMT", cellules: bilan, verifier: { colonne: "A", lignes: { 12: "Immobilisations", 14: "Stocks", 16: "Clients", 17: "Caisse", 18: "Banque", 22: "TOTAL ACTIF" } } },
      { feuille: "BILAN SMT", cellules: bilanPassif, verifier: { colonne: "H", lignes: { 12: "Compte exploitant", 14: "Résultat", 16: "Emprunt", 18: "Fournisseurs", 22: "TOTAL PASSIF" } } },
      { feuille: "CPTE DE RESULTAT SMT", cellules: compte, verifier: { colonne: "A", lignes: { ...Object.fromEntries(LIGNES_CR_SMT.map((x) => [x.ligne, x.libelle])), 15: "TOTAL DES RECETTES", 23: "TOTAL DEPENSES", 24: "SOLDE", 29: "DOTATIONS", 30: "Impot", 31: "TOTAL GENERAL", 32: "RESULTAT" } } },
      { feuille: "ETAT DES DETTES ET DES CREANCES", cellules: tiers },
    ],
  };
}
