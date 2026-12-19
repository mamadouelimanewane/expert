// Tableau des flux de trésorerie du SYCEBNL (méthode directe), lignes ZA à ZG.
// Modèle : SYCEBNL, états financiers (plan-comptable-ohada.com, page 348). Chaque mouvement d'un compte de
// trésorerie est classé d'après sa contrepartie ; les virements entre comptes de trésorerie sont neutres.
// Les écritures d'à-nouveaux (libellé « à nouveau », « ouverture », « report ») comptent dans la trésorerie d'ouverture.
// Le classement par contrepartie est une aide : l'expert-comptable le revoit avant d'arrêter l'état.

export type Ecriture = { date: string; libelle?: string | null; debitCompte: string; creditCompte: string; montant: number };

const TRESORERIE = ["50", "51", "52", "53", "54", "55", "56", "57", "58"];
export const estTresorerie = (c: string) => TRESORERIE.some((p) => c.startsWith(p));
const commence = (c: string, ...p: string[]) => p.some((x) => c.startsWith(x));
export const estANouveau = (libelle?: string | null) => !!libelle && /(à|a)[\s-]?nouveaux?|ouverture|report (de )?solde|solde initial/i.test(libelle);

export const LIGNES_TFT: { ref: string; libelle: string }[] = [
  { ref: "FA", libelle: "+ Encaissement des cotisations" },
  { ref: "FB", libelle: "+ Encaissement des subventions d'exploitation et d'équilibre" },
  { ref: "FC", libelle: "+ Encaissement des revenus liés à la générosité" },
  { ref: "FD", libelle: "+ Encaissement des revenus des manifestations" },
  { ref: "FE", libelle: "+ Encaissement des autres revenus" },
  { ref: "FF", libelle: "− Décaissement des sommes versées aux fournisseurs" },
  { ref: "FG", libelle: "− Décaissement des sommes versées au personnel" },
  { ref: "FH", libelle: "− Autres décaissements" },
  { ref: "FI", libelle: "− Décaissements liés aux acquisitions d'immobilisations incorporelles et corporelles" },
  { ref: "FJ", libelle: "− Décaissements liés aux acquisitions d'immobilisations financières" },
  { ref: "FK", libelle: "+ Encaissements liés aux cessions d'immobilisations incorporelles et corporelles" },
  { ref: "FL", libelle: "+ Encaissements liés aux cessions d'immobilisations financières" },
  { ref: "FM", libelle: "+ Encaissement des dotations et autres fonds propres" },
  { ref: "FN", libelle: "+ Subventions d'investissement reçues" },
  { ref: "FO", libelle: "− Décaissement des dotations et autres fonds propres" },
  { ref: "FP", libelle: "+ Encaissement provenant des emprunts et des autres dettes financières" },
  { ref: "FQ", libelle: "− Remboursements des emprunts et autres dettes financières" },
];

/** Ligne du tableau pour un mouvement de trésorerie, d'après le compte de contrepartie. */
export function classer(contrepartie: string, encaissement: boolean): string {
  const c = contrepartie;
  if (encaissement) {
    if (commence(c, "701")) return "FA";
    if (commence(c, "71", "88")) return "FB";
    if (commence(c, "704", "843")) return "FC";
    if (commence(c, "706")) return "FD";
    if (commence(c, "21", "22", "23", "24", "25", "82", "485")) return "FK";
    if (commence(c, "26", "27")) return "FL";
    if (commence(c, "14")) return "FN";
    if (commence(c, "10", "11", "12", "16", "17")) return "FM";
    if (commence(c, "18")) return "FP";
    return "FE";
  }
  if (commence(c, "21", "22", "23", "24", "25", "481", "404")) return "FI";
  if (commence(c, "26", "27")) return "FJ";
  if (commence(c, "40", "60", "61", "62", "63")) return "FF";
  if (commence(c, "42", "43", "66")) return "FG";
  if (commence(c, "10", "11", "12", "14", "16", "17")) return "FO";
  if (commence(c, "18")) return "FQ";
  return "FH";
}

export function tableauFlux(ecritures: Ecriture[], annee: number) {
  const debut = `${annee}-01-01`, fin = `${annee + 1}-01-01`;
  // Ouverture : les à-nouveaux de l'exercice s'ils existent, sinon le cumul des exercices antérieurs (jamais les deux).
  let anterieur = 0, aNouveaux = 0, avecANouveaux = false, mouvements = 0;
  const montants = new Map<string, number>(LIGNES_TFT.map((l) => [l.ref, 0]));
  const detail = new Map<string, Map<string, number>>();
  for (const e of ecritures) {
    const d = e.date.slice(0, 10);
    if (d >= fin) continue;
    const td = estTresorerie(e.debitCompte), tc = estTresorerie(e.creditCompte);
    const effet = (td ? e.montant : 0) - (tc ? e.montant : 0);
    if (d < debut) { anterieur += effet; continue; }
    if (estANouveau(e.libelle)) { if (td || tc) avecANouveaux = true; aNouveaux += effet; continue; }
    mouvements += effet;
    if (td === tc) continue; // virement interne ou écriture sans trésorerie
    const encaissement = td;
    const contrepartie = encaissement ? e.creditCompte : e.debitCompte;
    const ref = classer(contrepartie, encaissement);
    montants.set(ref, (montants.get(ref) ?? 0) + effet);
    const det = detail.get(ref) ?? new Map<string, number>();
    const cle = contrepartie.slice(0, 3);
    det.set(cle, (det.get(cle) ?? 0) + effet);
    detail.set(ref, det);
  }
  const v = (r: string) => Math.round(montants.get(r) ?? 0);
  const somme = (refs: string[]) => refs.reduce((t, r) => t + v(r), 0);
  const B = somme(["FA", "FB", "FC", "FD", "FE", "FF", "FG", "FH"]);
  const C = somme(["FI", "FJ", "FK", "FL"]);
  const D = somme(["FM", "FN", "FO"]);
  const E = somme(["FP", "FQ"]);
  const ouverture = avecANouveaux ? aNouveaux : anterieur;
  const cloture = ouverture + mouvements;
  const A = Math.round(ouverture), G = B + C + D + E, H = A + G;
  const ligne = (ref: string, libelle: string, montant: number, total = false) => ({ ref, libelle, montant, total, detail: total ? [] : [...(detail.get(ref) ?? new Map()).entries()].map(([compte, m]) => ({ compte, montant: Math.round(m) })).sort((a, b) => Math.abs(b.montant) - Math.abs(a.montant)) });
  const L = (ref: string) => ligne(ref, LIGNES_TFT.find((l) => l.ref === ref)!.libelle, v(ref));
  const lignes = [
    ligne("ZA", "Trésorerie nette au 1er janvier (trésorerie-actif − trésorerie-passif N−1)", A, true),
    ...["FA", "FB", "FC", "FD", "FE", "FF", "FG", "FH"].map(L),
    ligne("ZB", "Flux de trésorerie provenant des activités opérationnelles (B)", B, true),
    ...["FI", "FJ", "FK", "FL"].map(L),
    ligne("ZC", "Flux de trésorerie provenant des activités d'investissement (C)", C, true),
    ...["FM", "FN", "FO"].map(L),
    ligne("ZD", "Flux de trésorerie provenant des fonds propres (D)", D, true),
    ...["FP", "FQ"].map(L),
    ligne("ZE", "Trésorerie provenant des fonds étrangers (E)", E, true),
    ligne("", "Flux de trésorerie provenant des activités de financement (D + E)", D + E, true),
    ligne("ZF", "Variation de la trésorerie nette de la période (B + C + D + E)", G, true),
    ligne("ZG", "Trésorerie nette au 31 décembre (G + A)", H, true),
  ];
  const controle = Math.round(cloture);
  return { lignes, controle, ecart: H - controle, ouvertureDepuis: avecANouveaux ? "A_NOUVEAUX" : "EXERCICES_ANTERIEURS" };
}
