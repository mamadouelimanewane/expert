// Notes annexes au modèle officiel de la DGID (système normal) : chaque ligne des notes chiffrées est reliée aux
// comptes du SYSCOHADA révisé. Les lignes sont repérées par leur numéro dans le modèle et vérifiées par leur libellé.
// Rattachements à valider par un praticien ; les lignes sans compte évident (groupe, réserves de propriété) restent vides.
import type { Remplissage, Valeur } from "@/lib/xlsx/remplir-modele";

type Ligne = { l: number; lib: string; c: string[]; x?: string[]; sens: "D" | "C"; positif?: boolean };
type Total = { l: number; lib: string; de: number[]; moins?: number[] };
type Note = { feuille: string; variation: "PCT" | "VALEUR"; lignes: Ligne[]; totaux: Total[] };

const D = "D" as const, C = "C" as const;

export const NOTES_DGID: Note[] = [
  { feuille: "Note 6", variation: "PCT", lignes: [
    { l: 9, lib: "Marchandises", c: ["31"], sens: D }, { l: 10, lib: "Matières premières", c: ["32"], sens: D }, { l: 11, lib: "Autres approvisionnements", c: ["33"], sens: D },
    { l: 12, lib: "Produits en cours", c: ["34"], sens: D }, { l: 13, lib: "Services en cours", c: ["35"], sens: D }, { l: 14, lib: "Produits finis", c: ["36"], sens: D },
    { l: 15, lib: "Produits intermédiaires", c: ["37"], sens: D }, { l: 16, lib: "Stocks en cours de route", c: ["38"], sens: D },
    { l: 18, lib: "Dépréciations des stocks", c: ["39"], sens: C },
  ], totaux: [{ l: 17, lib: "TOTAL BRUT STOCKS", de: [9, 10, 11, 12, 13, 14, 15, 16] }, { l: 20, lib: "Total net", de: [17], moins: [18] }] },
  { feuille: "Note 7", variation: "PCT", lignes: [
    { l: 9, lib: "Clients (hors", c: ["411", "413"], x: ["4112"], sens: D }, { l: 10, lib: "Clients effets à recevoir (hors", c: ["412"], x: ["4122"], sens: D },
    { l: 12, lib: "Clients et effets à recevoir Groupe", c: ["4112", "4122"], sens: D }, { l: 13, lib: "Créances sur cession", c: ["414"], sens: D },
    { l: 14, lib: "Clients effets escomptés", c: ["415"], sens: D }, { l: 15, lib: "Créances litigieuses", c: ["416"], sens: D }, { l: 16, lib: "Clients produits à recevoir", c: ["418"], sens: D },
    { l: 18, lib: "Dépréciations des comptes clients", c: ["491"], sens: C },
    { l: 20, lib: "Clients, avances reçues hors groupe", c: ["4191"], sens: C }, { l: 22, lib: "Autres clients créditeurs", c: ["419"], x: ["4191"], sens: C },
  ], totaux: [{ l: 17, lib: "TOTAL BRUT CLIENTS", de: [9, 10, 12, 13, 14, 15, 16] }, { l: 19, lib: "TOTAL NET", de: [17], moins: [18] }, { l: 23, lib: "TOTAL CLIENTS CREDITEURS", de: [20, 22] }] },
  { feuille: "Note 11", variation: "PCT", lignes: [
    { l: 9, lib: "Banques locales", c: ["521"], sens: D, positif: true }, { l: 10, lib: "Banques autres états", c: ["522"], sens: D, positif: true },
    { l: 11, lib: "Banques, dépôt à terme", c: ["525"], sens: D, positif: true }, { l: 12, lib: "Autres banques", c: ["523", "524"], sens: D, positif: true },
    { l: 13, lib: "Banques, intérêts courus", c: ["526"], sens: D, positif: true }, { l: 14, lib: "Chèques postaux", c: ["531"], sens: D, positif: true },
    { l: 15, lib: "Autres établissements financiers", c: ["532", "533", "538"], sens: D, positif: true }, { l: 16, lib: "Etablissements financiers intérêts courus", c: ["536"], sens: D, positif: true }, { l: 17, lib: "Instruments de trésorerie", c: ["54"], sens: D, positif: true },
    { l: 18, lib: "Caisse", c: ["57"], sens: D, positif: true }, { l: 19, lib: "Casse électronique", c: ["55"], sens: D, positif: true }, { l: 20, lib: "Régies d'avances", c: ["58"], sens: D, positif: true },
    { l: 22, lib: "Dépréciations", c: ["59"], sens: C },
  ], totaux: [{ l: 21, lib: "TOTAL BRUT DISPONIBILITES", de: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] }, { l: 24, lib: "TOTAL NET", de: [21], moins: [22] }] },
  { feuille: "Note 17", variation: "PCT", lignes: [
    { l: 9, lib: "Fournisseurs dettes en compte", c: ["401"], x: ["4012"], sens: C }, { l: 10, lib: "Fournisseurs effets à payer", c: ["402"], x: ["4022"], sens: C },
    { l: 11, lib: "Fournisseurs, dettes et effets à payer (groupe)", c: ["4012", "4022"], sens: C }, { l: 12, lib: "Fournisseurs, factures non parvenues (hors", c: ["408"], sens: C },
    { l: 16, lib: "Fournisseurs, avances et acomptes (hors", c: ["4091"], sens: D }, { l: 18, lib: "Autres fournisseurs débiteurs", c: ["409"], x: ["4091"], sens: D },
  ], totaux: [{ l: 14, lib: "TOTAL FOURNISSEURS", de: [9, 10, 11, 12] }, { l: 19, lib: "TOTAL FOURNISSEURS DEBITEURS", de: [16, 18] }] },
  { feuille: "Note 18", variation: "VALEUR", lignes: [
    { l: 9, lib: "Personnel congés à payer", c: ["4282"], sens: C }, { l: 10, lib: "Personnel rémunérations dues", c: ["422"], sens: C },
    { l: 11, lib: "Autres personnel", c: ["421", "423", "424", "425", "426", "427", "428"], x: ["4282"], sens: C },
    { l: 12, lib: "Caisse de sécurité sociale", c: ["431"], sens: C }, { l: 13, lib: "Caisse de retraite", c: ["432"], sens: C }, { l: 14, lib: "Autres organismes sociaux", c: ["433", "434", "435", "436", "437", "438"], sens: C },
    { l: 17, lib: "Etat, impôts sur les bénéfices", c: ["441"], sens: C }, { l: 18, lib: "Etat, impôts et taxes", c: ["442"], sens: C }, { l: 19, lib: "Etat, TVA", c: ["443", "444"], sens: C },
    { l: 20, lib: "Etat, impôts retenus à la source", c: ["447"], sens: C }, { l: 21, lib: "Autres dettes Etat", c: ["448", "449"], sens: C },
  ], totaux: [{ l: 15, lib: "TOTAL DETTES SOCIALES", de: [9, 10, 11, 12, 13, 14] }, { l: 22, lib: "TOTAL DETTES FISCALES", de: [17, 18, 19, 20, 21] }, { l: 24, lib: "TOTAL DETTES SOCIALES ET FISCALES", de: [15, 22] }] },
  { feuille: "Note 20", variation: "PCT", lignes: [
    { l: 9, lib: "Escomptes de crédit de campagne", c: ["564"], sens: C }, { l: 10, lib: "Escomptes de crédit ordinaires", c: ["565"], sens: C },
    { l: 13, lib: "Banques locales", c: ["521"], sens: C, positif: true }, { l: 14, lib: "Banques autres états", c: ["522"], sens: C, positif: true }, { l: 15, lib: "Autres banques", c: ["523", "524"], sens: C, positif: true },
    { l: 16, lib: "Banques intérêts courus", c: ["566"], sens: C }, { l: 17, lib: "Crédits de trésorerie", c: ["561"], sens: C },
  ], totaux: [{ l: 11, lib: "TOTAL BANQUES, CREDITS D'ESCOMPTE", de: [9, 10] }, { l: 18, lib: "TOTAL BANQUES, CREDITS DE TRESORERIE", de: [13, 14, 15, 16, 17] }, { l: 20, lib: "TOTAL GENERAL", de: [11, 18] }] },
  { feuille: "Note 21", variation: "PCT", lignes: [
    // Ventilation par le quatrième chiffre du compte : 1 dans la région, 2 hors région, 3 et 4 groupe, 5 internet ; le reste est porté « dans la région ».
    { l: 9, lib: "Ventes dans la région", c: ["701"], x: ["7012", "7013", "7014", "7015"], sens: C }, { l: 10, lib: "Ventes hors région", c: ["7012"], sens: C }, { l: 11, lib: "Ventes Groupe", c: ["7013", "7014"], sens: C }, { l: 12, lib: "Ventes sur internet", c: ["7015"], sens: C },
    { l: 15, lib: "Ventes dans la région", c: ["702", "703", "704"], x: ["7022", "7023", "7024", "7025", "7032", "7033", "7034", "7035", "7042", "7043", "7044", "7045"], sens: C }, { l: 16, lib: "Ventes hors région", c: ["7022", "7032", "7042"], sens: C }, { l: 17, lib: "Ventes Groupe", c: ["7023", "7024", "7033", "7034", "7043", "7044"], sens: C }, { l: 18, lib: "Ventes sur internet", c: ["7025", "7035", "7045"], sens: C },
    { l: 21, lib: "Ventes dans la région", c: ["705", "706"], x: ["7052", "7053", "7054", "7055", "7062", "7063", "7064", "7065"], sens: C }, { l: 22, lib: "Ventes hors région", c: ["7052", "7062"], sens: C }, { l: 23, lib: "Ventes Groupe", c: ["7053", "7054", "7063", "7064"], sens: C }, { l: 24, lib: "Ventes sur internet", c: ["7055", "7065"], sens: C },
    { l: 27, lib: "Produits accessoires", c: ["707"], sens: C }, { l: 32, lib: "Production immobilisée", c: ["72"], sens: C }, { l: 33, lib: "Subventions d'exploitation", c: ["71"], sens: C }, { l: 34, lib: "Autres produits", c: ["75"], sens: C },
  ], totaux: [{ l: 13, lib: "TOTAL VENTES MARCHANDISES", de: [9, 10, 11, 12] }, { l: 19, lib: "TOTAL VENTES DE PRODUITS FABRIQUES", de: [15, 16, 17, 18] }, { l: 25, lib: "TOTAL VENTES DE TRAVAUX", de: [21, 22, 23, 24] }, { l: 30, lib: "TOTAL CHIFFRE D'AFFAIRES", de: [13, 19, 25, 27] }, { l: 35, lib: "TOTAL AUTRES PRODUITS", de: [32, 33, 34] }, { l: 37, lib: "TOTAL", de: [30, 35] }] },
  { feuille: "Note 22", variation: "PCT", lignes: [
    { l: 9, lib: "Achats dans la région", c: ["601"], x: ["6012", "6013", "6014", "6015", "6019"], sens: D }, { l: 10, lib: "Achats hors région", c: ["6012"], sens: D }, { l: 11, lib: "Achats Groupe", c: ["6013", "6014"], sens: D },
    { l: 14, lib: "Achats dans la région", c: ["602"], x: ["6022", "6023", "6024", "6025", "6029"], sens: D }, { l: 15, lib: "Achats hors région", c: ["6022"], sens: D }, { l: 16, lib: "Achats Groupe", c: ["6023", "6024"], sens: D },
    { l: 19, lib: "Matières consommables", c: ["6041"], sens: D }, { l: 20, lib: "Matières combustibles", c: ["6042"], sens: D }, { l: 21, lib: "Produits d'entretien", c: ["6043"], sens: D },
    { l: 22, lib: "Fournitures d'atelier", c: ["6044", "6046", "6047"], sens: D }, { l: 23, lib: "Eau", c: ["6051"], sens: D }, { l: 24, lib: "Electricité", c: ["6052"], sens: D }, { l: 25, lib: "Autres énergies", c: ["6053"], sens: D },
    { l: 26, lib: "Fournitures d'entretien", c: ["6054"], sens: D }, { l: 27, lib: "Fourniture de bureau", c: ["6055"], sens: D }, { l: 28, lib: "Petit matériel", c: ["6056"], sens: D },
    { l: 29, lib: "Achats d'études", c: ["6057", "6058", "6059", "605"], x: ["6051", "6052", "6053", "6054", "6055", "6056"], sens: D }, { l: 30, lib: "Achats d'emballages", c: ["608"], sens: D },
    { l: 31, lib: "Frais sur achats", c: ["6015", "6025", "6045"], sens: D }, { l: 32, lib: "Remises rabais", c: ["6019", "6029", "6049", "609"], sens: D },
  ], totaux: [{ l: 12, lib: "TOTAL ACHATS DE MARCHANDISES", de: [9, 10, 11] }, { l: 17, lib: "TOTAL ACHATS MATIERES PREMIERES", de: [14, 15, 16] }, { l: 33, lib: "TOTAL AUTRES ACHATS", de: [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32] }] },
  { feuille: "Note 23", variation: "PCT", lignes: [
    { l: 9, lib: "Transports sur ventes", c: ["612"], sens: D }, { l: 10, lib: "Transports pour le compte de tiers", c: ["613"], sens: D }, { l: 11, lib: "Transports du personnel", c: ["614"], sens: D },
    { l: 12, lib: "Transports  de plis", c: ["616"], sens: D }, { l: 13, lib: "Autres transports", c: ["61"], x: ["612", "613", "614", "616"], sens: D },
  ], totaux: [{ l: 14, lib: "TOTAL", de: [9, 10, 11, 12, 13] }] },
  { feuille: "Note 24", variation: "PCT", lignes: [
    { l: 9, lib: "Sous-traitance générale", c: ["621"], sens: D }, { l: 10, lib: "Locations et charges locatives", c: ["622"], sens: D }, { l: 11, lib: "Redevances de location acquisition", c: ["623"], sens: D },
    { l: 12, lib: "Entretien, réparations", c: ["624"], sens: D }, { l: 13, lib: "Primes d'assurance", c: ["625"], sens: D }, { l: 14, lib: "Etudes, recherches", c: ["626"], sens: D },
    { l: 15, lib: "Publicité, publications", c: ["627"], sens: D }, { l: 16, lib: "Frais de télécommunications", c: ["628"], sens: D }, { l: 17, lib: "Frais bancaires", c: ["631"], sens: D },
    { l: 18, lib: "Rémunérations d'intermédiaires", c: ["632"], sens: D }, { l: 19, lib: "Frais de formation", c: ["633"], sens: D }, { l: 20, lib: "Redevances pour brevets", c: ["634"], sens: D },
    { l: 22, lib: "Autres charges externes", c: ["62", "63"], x: ["621", "622", "623", "624", "625", "626", "627", "628", "631", "632", "633", "634", "637"], sens: D },
  ], totaux: [{ l: 24, lib: "TOTAL", de: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22] }] },
  { feuille: "Note 25", variation: "PCT", lignes: [
    { l: 9, lib: "Impôts et taxes directs", c: ["641"], sens: D }, { l: 10, lib: "Impôts et taxes indirects", c: ["645"], sens: D }, { l: 11, lib: "Droits d'enregistrement", c: ["646"], sens: D },
    { l: 12, lib: "Pénalités et amendes fiscales", c: ["647"], sens: D }, { l: 13, lib: "Autres impôts et taxes", c: ["64"], x: ["641", "645", "646", "647"], sens: D },
  ], totaux: [{ l: 15, lib: "TOTAL", de: [9, 10, 11, 12, 13] }] },
  { feuille: "Note 26", variation: "PCT", lignes: [
    { l: 9, lib: "Pertes sur créances clients", c: ["651"], x: ["6515"], sens: D }, { l: 10, lib: "Pertes sur autres débiteurs", c: ["6515"], sens: D }, { l: 11, lib: "Quote-part de résultat", c: ["652"], sens: D },
    { l: 12, lib: "Valeur nette comptable des cessions", c: ["654"], sens: D }, { l: 13, lib: "Indemnités de fonction", c: ["6581"], sens: D }, { l: 14, lib: "Dons et mécénat", c: ["6582", "6583"], sens: D },
    { l: 15, lib: "Autres charges diverses", c: ["65"], x: ["651", "652", "654", "6581", "6582", "6583", "659"], sens: D }, { l: 16, lib: "Charges pour provisions", c: ["659"], sens: D },
  ], totaux: [{ l: 18, lib: "TOTAL", de: [9, 10, 11, 12, 13, 14, 15, 16] }] },
  { feuille: "Note 27A", variation: "PCT", lignes: [
    { l: 9, lib: "Rémunérations directes", c: ["661", "662"], sens: D }, { l: 10, lib: "Indemnités forfaitaires", c: ["663"], sens: D }, { l: 11, lib: "Charges sociales", c: ["664"], sens: D },
    { l: 12, lib: "Rémunérations et charges sociales de l'exploitant", c: ["666"], sens: D }, { l: 13, lib: "Rémunération transférée", c: ["667", "637"], sens: D }, { l: 14, lib: "Autres charges sociales", c: ["668"], sens: D },
  ], totaux: [{ l: 16, lib: "TOTAL", de: [9, 10, 11, 12, 13, 14] }] },
  { feuille: "Note 29", variation: "PCT", lignes: [
    { l: 9, lib: "Intérêts des emprunts", c: ["671"], sens: D }, { l: 10, lib: "Intérêts dans loyers", c: ["672"], sens: D }, { l: 11, lib: "Escomptes accordés", c: ["673"], sens: D },
    { l: 12, lib: "Autres intérêts", c: ["674"], sens: D }, { l: 13, lib: "Escomptes des effets", c: ["675"], sens: D }, { l: 14, lib: "Pertes de change", c: ["676"], sens: D },
    { l: 15, lib: "Pertes sur cessions de titres", c: ["677"], sens: D }, { l: 17, lib: "Pertes sur risques financiers", c: ["678"], sens: D }, { l: 18, lib: "Charges pour dépréciations", c: ["679"], sens: D },
    { l: 21, lib: "Intérêts de prêts", c: ["771"], sens: C }, { l: 22, lib: "Revenus de participations", c: ["772"], sens: C }, { l: 23, lib: "Escomptes obtenus", c: ["773"], sens: C },
    { l: 24, lib: "Revenus de placement", c: ["774"], sens: C }, { l: 25, lib: "Intérêts dans loyers de location-financement", c: ["775"], sens: C }, { l: 26, lib: "Gains de change", c: ["776"], sens: C },
    { l: 27, lib: "Gains sur cessions de titres", c: ["777"], sens: C }, { l: 28, lib: "Gains sur risques financiers", c: ["778"], sens: C }, { l: 29, lib: "Reprises de charges", c: ["779"], sens: C },
  ], totaux: [{ l: 19, lib: "SOUS TOTAL FRAIS FINANCIERS", de: [9, 10, 11, 12, 13, 14, 15, 17, 18] }, { l: 30, lib: "SOUS TOTAL REVENUS FINANCIERS", de: [21, 22, 23, 24, 25, 26, 27, 28, 29] }] },
];

export type SoldeCompte = { numero: string; debit: number; credit: number };

const r = (n: number) => Math.round(n);

/** Montant d'une ligne : solde des comptes visés, dans le sens de la ligne ; « positif » ne retient que les comptes de ce sens (banques débitrices / créditrices). */
export function montantLigne(balance: SoldeCompte[], ligne: Pick<Ligne, "c" | "x" | "sens" | "positif">) {
  let s = 0;
  for (const b of balance) {
    if (!ligne.c.some((p) => b.numero.startsWith(p)) || (ligne.x ?? []).some((p) => b.numero.startsWith(p))) continue;
    const solde = ligne.sens === "D" ? b.debit - b.credit : b.credit - b.debit;
    if (ligne.positif && solde < 0) continue;
    s += solde;
  }
  return r(s);
}

/** Calcule les valeurs N et N-1 de toutes les notes reliées. */
export function valeursNotes(n: SoldeCompte[], n1: SoldeCompte[] | null) {
  return NOTES_DGID.map((note) => {
    const v = new Map<number, { n: number; n1: number | null }>();
    for (const l of note.lignes) v.set(l.l, { n: montantLigne(n, l), n1: n1 ? montantLigne(n1, l) : null });
    for (const t of note.totaux) {
      const s = (k: "n" | "n1") => t.de.reduce((a, l) => a + (v.get(l)?.[k] ?? 0), 0) - (t.moins ?? []).reduce((a, l) => a + (v.get(l)?.[k] ?? 0), 0);
      v.set(t.l, { n: r(s("n")), n1: n1 ? r(s("n1")) : null });
    }
    return { note, valeurs: v, nonVide: [...v.values()].some((x) => x.n !== 0 || (x.n1 ?? 0) !== 0) };
  });
}

/** Remplissages des notes (colonnes B = N, C = N-1, D = variation), contrôlés par libellé, et coche des notes présentées (fiche R4). */
export function remplissageNotes(n: SoldeCompte[], n1: SoldeCompte[] | null): Remplissage[] {
  const res = valeursNotes(n, n1);
  const remplissages: Remplissage[] = [];
  const presentees: Record<string, Record<string, Valeur>> = {};
  for (const { note, valeurs, nonVide } of res) {
    if (!nonVide) continue;
    const cellules: Record<string, Valeur> = {};
    for (const [ligne, x] of valeurs) {
      cellules[`B${ligne}`] = x.n || null;
      cellules[`C${ligne}`] = x.n1 ?? null;
      const variation = x.n1 === null ? null : note.variation === "VALEUR" ? x.n - x.n1 : x.n1 ? Math.round(((x.n - x.n1) / Math.abs(x.n1)) * 1000) / 10 : null;
      cellules[`D${ligne}`] = variation;
    }
    remplissages.push({ feuille: note.feuille, cellules, verifier: { colonne: "A", lignes: Object.fromEntries([...note.lignes, ...note.totaux].map((l) => [l.l, l.lib])) } });
    presentees[note.feuille.toUpperCase()] = { C: "X", D: null };
  }
  if (Object.keys(presentees).length) remplissages.push({ feuille: "Tableau des Notes R4", parTexte: { colonne: "A", valeurs: presentees } });
  return remplissages;
}
