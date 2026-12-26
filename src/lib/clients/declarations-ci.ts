// Côte d'Ivoire : contenu des déclarations fiscales d'existence (DFE) et de cessation ou cession d'activité (DFC) des
// personnes morales, selon les imprimés de la DGI (www.dgi.gouv.ci, rubrique Imprimés). Les imprimés n'existent qu'en PDF :
// le classeur reprend leurs rubriques (A à I ou A à K) dans l'ordre, prérempli depuis la fiche dossier et la fiche juridique.
import * as XLSX from "xlsx";
import { IMPOTS_CESSATION_CI, MOTIFS_CESSATION, NATURES_ETABLISSEMENT, OBLIGATIONS_CI, REGIMES_PARTICULIERS, repartitionCapital, type FicheJuridique } from "./fiche-juridique";

export type ClientDeclaration = { raisonSociale: string; formeJuridique: string; rccm: string; ncc: string; adresse: string; ville: string; telephone: string; email: string; regimeFiscal: string };
export type CabinetDeclaration = { nom: string; ncc: string; adresse: string; email: string; telephone: string };

const X = (b: boolean) => (b ? "X" : "");
const dateFr = (j: string) => (j ? j.split("-").reverse().join("/") : "");
type Ligne = (string | number | null)[];

/** Régime d'imposition de l'imprimé ivoirien d'après le régime du dossier, si la fiche ne le précise pas. */
function regime(f: FicheJuridique, c: ClientDeclaration) {
  if (f.regimeImposition) return f.regimeImposition;
  return ({ REEL_NORMAL: "RNI", REEL_SIMPLIFIE: "RSI", MICRO_ENTREPRISE: "IM" } as Record<string, string>)[c.regimeFiscal] ?? "";
}

function identification(c: ClientDeclaration, f: FicheJuridique, dfe: boolean): Ligne[] {
  const reg = regime(f, c);
  return [
    ["A- IDENTIFICATION DU CONTRIBUABLE"],
    ["Raison sociale", c.raisonSociale],
    ["Sigle", f.sigle, "Forme juridique", c.formeJuridique],
    ["Adresse postale", f.adressePostale],
    ["Téléphone n°", f.telephones || c.telephone],
    ["Fax n°", f.fax, "Email", c.email],
    ["Registre du commerce n°", c.rccm],
    ["délivré le", dateFr(f.rccmDelivreLe), "par", f.rccmDelivrePar],
    ...(dfe ? [["Code CDI", f.codeCdi], ["N° de compte contribuable", c.ncc], ["Code activité", f.codeActivite]] : [["N° de compte contribuable", c.ncc]]),
    ["Régime d'imposition", `RNI ${X(reg === "RNI")}`, `RSI ${X(reg === "RSI")}`, `IM ${X(reg === "IM")}`, `TEE ${X(reg === "TEE")}`, ...(dfe ? [`Employeur ${X(f.employeur)}`] : [])],
  ];
}

function localisation(f: FicheJuridique, c: ClientDeclaration, lettre: string, avecVille: boolean): Ligne[] {
  const l = f.localisation;
  return [
    [`${lettre}- LOCALISATION DU SIEGE SOCIAL`],
    ...(avecVille ? [["Ville", l.ville || c.ville, "Commune", l.commune]] : [["Commune", l.commune]]),
    ["Quartier", l.quartier, "Rue", l.rue],
    ["Lot n°", l.lot, "Ilot", l.ilot],
    ["Réf. cadastrale - Section", l.section, "Parcelle", l.parcelle],
    ["TF N°", l.titreFoncier],
  ];
}

function etablissements(f: FicheJuridique, lettre: string): Ligne[] {
  return [
    [`${lettre}- AUTRES ETABLISSEMENTS`], ["Nature", "Nombre", "Localité"],
    ...NATURES_ETABLISSEMENT.map((n) => { const e = f.etablissements.filter((x) => x.nature === n); return [n, e.length ? e.reduce((s, x) => s + x.nombre, 0) : null, e.map((x) => x.localite).filter(Boolean).join(", ")]; }),
  ];
}

function activites(f: FicheJuridique, lettre: string): Ligne[] {
  return [
    [`${lettre}- ACTIVITES`],
    ["Activité principale - Nature exacte", f.activitePrincipale.nature], ["Date de début", dateFr(f.activitePrincipale.debut)],
    ["Autres activités - Nature exacte", f.autresActivites.nature], ["Date de début", dateFr(f.autresActivites.debut)],
  ];
}

function capital(f: FicheJuridique, lettre: string): Ligne[] {
  const r = repartitionCapital(f);
  const six = r.lignes.slice(0, 6), autres = r.lignes.slice(6);
  return [
    [`${lettre}- ACTIONNAIRES OU ASSOCIES ET REPARTITION DU CAPITAL SOCIAL`],
    ["Capital social", f.capitalSocial],
    ["", "Nom et prénom(s) ou raison sociale", "Adresse", "Nationalité", "Part dans le capital - Montant", "%"],
    ...Array.from({ length: 6 }, (_, i) => { const a = six[i]; return [`${i + 1}-`, a?.nom ?? "", a?.adresse ?? "", a?.nationalite ?? "", a ? a.montant : null, a ? a.pourcentage : null]; }),
    ["Autres", autres.length ? `${autres.length} associé(s) — état annexé` : "", "", "", autres.length ? autres.reduce((s, a) => s + a.montant, 0) : null, autres.length ? Math.round(autres.reduce((s, a) => s + a.pourcentage, 0) * 100) / 100 : null],
    ["TOTAL", "", "", "", r.total, r.lignes.length ? 100 : null],
    ...(autres.length ? [[], ["ETAT ANNEXE - Autres associés"], ...autres.map((a) => ["", a.nom, a.adresse, a.nationalite, a.montant, a.pourcentage])] : []),
  ];
}

function dirigeantEtAutres(f: FicheJuridique, cab: CabinetDeclaration, lDir: string, lAutres: string, dfe: boolean): Ligne[] {
  const d = f.dirigeant, p = f.proprietaireLocal;
  return [
    [`${lDir}- ${dfe ? "DIRIGEANT OU GERANT" : "DIRIGEANT"}`],
    ["Nom et prénom(s)", d.nom, "Qualité", d.qualite], ["BP", d.bp, "Tél", d.tel, "Email", d.email],
    [`${lAutres}- AUTRES RENSEIGNEMENTS`],
    ["a) Propriétaire du local professionnel"], ["Nom et prénom(s) ou raison sociale", p.nom], ["N° de compte contribuable", p.ncc],
    ["Adresse postale", p.adresse, "Email", p.email], ["Tél", p.tel, "Fax", p.fax],
    ["b) Suivi comptable"], ["Cabinet comptable ou centre de gestion agréé", cab.nom], ["N° de compte contribuable", cab.ncc],
    ["Adresse postale", cab.adresse, "Email", cab.email], ["Tél", cab.telephone],
  ];
}

function regimes(f: FicheJuridique, titre: string): Ligne[] {
  const r = f.regimeParticulier;
  return [
    [titre], ["Nature du régime"], ...REGIMES_PARTICULIERS.map((n) => [n, X(r.nature === n)]),
    ["A préciser", r.precision],
    ["Période d'exonération : début", dateFr(r.debut), "fin", dateFr(r.fin)],
    ["Exonération", r.exoneration === "TOTALE" ? "Totale" : r.exoneration === "PARTIELLE" ? "Partielle" : ""],
    ["Montant de l'exonération", r.montant],
  ];
}

const visa = (lettre: string): Ligne[] => [[`${lettre}- VISA ET SIGNATURE`], ["Déclaration certifiée sincère"], ["A", "", "le", ""], ["Nom du signataire", ""], ["Qualité du signataire", ""], ["Signature et cachet du contribuable"]];

/** Champs indispensables encore vides, pour l'avertissement affiché au cabinet. */
export function manquantsDeclaration(c: ClientDeclaration, f: FicheJuridique, type: "DFE" | "DFC") {
  const m: string[] = [];
  if (!c.ncc) m.push("N° de compte contribuable");
  if (!c.rccm) m.push("registre du commerce");
  if (!c.formeJuridique) m.push("forme juridique");
  if (!f.dirigeant.nom) m.push("dirigeant");
  if (!f.localisation.commune) m.push("commune du siège");
  if (f.capitalSocial == null) m.push("capital social");
  if (!f.associes.length) m.push("associés");
  const ecart = repartitionCapital(f).ecart;
  if (f.associes.length && f.capitalSocial != null && ecart) m.push(`répartition du capital (écart de ${ecart.toLocaleString("fr-FR")} avec le capital social)`);
  if (type === "DFE" && !f.activitePrincipale.nature) m.push("activité principale");
  if (type === "DFC" && !f.cessation.date && !f.cession.date) m.push("date de cessation ou de cession");
  return m;
}

export function classeurDeclarationCI(type: "DFE" | "DFC", c: ClientDeclaration, f: FicheJuridique, cab: CabinetDeclaration) {
  let lignes: Ligne[];
  if (type === "DFE") {
    lignes = [
      ["REPUBLIQUE DE COTE D'IVOIRE — DIRECTION GENERALE DES IMPOTS"], ["DECLARATION FISCALE D'EXISTENCE — PERSONNES MORALES (contenu)"], [],
      ...identification(c, f, true),
      ["Obligations fiscales"], ...OBLIGATIONS_CI.map((o) => [o, X(f.obligations.includes(o))]), ["Autres (à préciser)", f.autresObligations],
      ...regimes(f, "Régimes particuliers — fondement de l'exonération"), [],
      ...localisation(f, c, "B", true), [], ...etablissements(f, "C"), [], ...activites(f, "D"), [],
      ["E- CHIFFRE D'AFFAIRES"], ["Chiffre d'affaires prévisionnel", f.chiffreAffairesPrevisionnel], [],
      ...capital(f, "F"), [], ...dirigeantEtAutres(f, cab, "G", "H", true), [], ...visa("I"), [],
      ["Pièces à joindre : statuts de la société, pièces d'identité des associés et du dirigeant, contrat de bail, justificatif du régime particulier (agrément, convention)."],
    ];
  } else {
    const ces = f.cessation, cs = f.cession;
    lignes = [
      ["REPUBLIQUE DE COTE D'IVOIRE — DIRECTION GENERALE DES IMPOTS"], ["DECLARATION FISCALE DE CESSATION OU DE CESSION D'ACTIVITE — PERSONNES MORALES (contenu)"], [],
      ...identification(c, f, false),
      ["Suspension d'activité souscrite le", dateFr(ces.suspensionLe)],
      ["IMPOTS ET TAXES DUS A LA DATE DE CESSATION OU DE CESSION"], ...IMPOTS_CESSATION_CI.map((i) => [i, X(ces.impotsDus.includes(i))]), ["A préciser", ces.autresImpots], [],
      ...localisation(f, c, "B", false), [], ...etablissements(f, "C"), [], ...activites(f, "D"), [],
      ...capital(f, "E"), [], ...dirigeantEtAutres(f, cab, "F", "G", false), [],
      ...regimes(f, "H- REGIMES PARTICULIERS"), [],
      ["I- CESSATION D'ACTIVITE"], ["Date de la cessation d'activité", dateFr(ces.date)], ["Motifs de la cessation"],
      ...MOTIFS_CESSATION.map((m) => [m, X(ces.motif === m)]), ["A préciser", ces.precision], [],
      ["J- CESSION D'ACTIVITE"], ["Date de la cession", dateFr(cs.date)], ["Bénéfice déclaré lors de la cession", cs.beneficeDeclare], ["Montant de la cession", cs.montant],
      ["Nom et prénoms du cessionnaire", cs.cessionnaire], ["Numéro de compte contribuable", cs.ncc], ["Adresse", cs.adresse, "BP", cs.bp, "Tél.", cs.tel], [],
      ...visa("K"),
    ];
  }
  const ws = XLSX.utils.aoa_to_sheet(lignes);
  ws["!cols"] = [{ wch: 44 }, { wch: 36 }, { wch: 26 }, { wch: 22 }, { wch: 22 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, type);
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as ArrayBuffer);
}
