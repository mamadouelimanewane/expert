// Liaison paie → comptabilité : écritures de salaires détaillées par organisme, règlements des salaires,
// versements d'avances et reversements aux organismes. Fonctions pures ; comptes paramétrables par dossier.
// Comptes par défaut SYSCOHADA validés provisoirement, à confirmer par le praticien du dossier.
import type { Ligne } from "./journal";
import type { ComptesDossier } from "./parametres";

export type PosteSocial = "RETRAITE" | "SECURITE_SOCIALE" | "AUTRES_ORGANISMES" | "TAXES_SALAIRES";
export const LIBELLES_POSTES: Record<PosteSocial | "IMPOTS", string> = {
  RETRAITE: "Caisse de retraite", SECURITE_SOCIALE: "Sécurité sociale (prestations familiales, accidents du travail)", AUTRES_ORGANISMES: "Autres organismes sociaux (maladie)", TAXES_SALAIRES: "Taxes patronales sur salaires", IMPOTS: "Impôts retenus sur salaires",
};

export const COMPTES_PAIE_DEFAUT = {
  retraite: "432100", securiteSociale: "431100", autresOrganismes: "433100",
  taxesSalairesCharge: "641300", taxesSalairesDette: "447200",
  avances: "421100", oppositions: "423100", mobileMoney: "521100",
};
export type ComptesPaie = typeof COMPTES_PAIE_DEFAUT;
export const LIBELLES_COMPTES_PAIE: Record<keyof ComptesPaie, string> = {
  retraite: "Caisse de retraite (IPRES, CNPS retraite)", securiteSociale: "Sécurité sociale (CSS, CNPS prestations familiales et accidents)", autresOrganismes: "Autres organismes sociaux (IPM, CMU)",
  taxesSalairesCharge: "Taxes sur salaires, charge (CFCE, FDFP)", taxesSalairesDette: "Taxes sur salaires, à payer", avances: "Personnel, avances et acomptes", oppositions: "Personnel, oppositions et retenues", mobileMoney: "Trésorerie Mobile Money",
};

export const PARAMETRES_PAIE_DEFAUT = { detail: true, parSalarie: false, auto: false, comptes: COMPTES_PAIE_DEFAUT };
export type ParametresPaieCompta = typeof PARAMETRES_PAIE_DEFAUT;

export function lireParametresPaie(brut: unknown): ParametresPaieCompta {
  const p = (brut && typeof brut === "object" ? brut : {}) as Partial<ParametresPaieCompta> & { comptes?: Record<string, unknown> };
  const comptes = { ...COMPTES_PAIE_DEFAUT };
  for (const k of Object.keys(COMPTES_PAIE_DEFAUT) as (keyof ComptesPaie)[]) { const v = p.comptes?.[k]; if (typeof v === "string" && /^[1-9]\d{1,11}$/.test(v)) comptes[k] = v; }
  return { detail: p.detail !== false, parSalarie: !!p.parSalarie, auto: !!p.auto, comptes };
}

export type BulletinPaie = {
  id: string; employeeId: string; nom: string; country: string;
  grossSalary: number; netSalary: number; taxes: number; employeeSocials: number; employerSocials: number;
  detail?: Record<string, number> | null; retenues?: unknown; netAPayer?: number | null;
};
type Part = { poste: PosteSocial; libelle: string; salarie: number; patronal: number };

const v = (d: Record<string, number> | null | undefined, k: string) => Number(d?.[k] ?? 0) || 0;

/** Ventilation des cotisations d'un bulletin par organisme, d'après le détail du moteur du pays. */
export function ventilerCotisations(b: BulletinPaie): { parts: Part[]; ecartSalarie: number; ecartPatronal: number; detaille: boolean } {
  const d = b.detail;
  let parts: Part[] = [];
  if (d && b.country === "SN") {
    parts = [
      { poste: "RETRAITE", libelle: "IPRES", salarie: v(d, "ipresRegimeGeneral") + v(d, "ipresRegimeComplementaire"), patronal: v(d, "ipresRegimeGeneralPatronal") + v(d, "ipresRegimeComplementairePatronal") },
      { poste: "SECURITE_SOCIALE", libelle: "CSS", salarie: 0, patronal: v(d, "cssPrestationsFamiliales") + v(d, "cssAccidentTravail") },
      { poste: "AUTRES_ORGANISMES", libelle: "IPM", salarie: v(d, "ipmSalarial"), patronal: v(d, "ipmPatronal") },
      { poste: "TAXES_SALAIRES", libelle: "CFCE", salarie: 0, patronal: v(d, "cfce") },
    ];
  } else if (d && b.country === "CI") {
    parts = [
      { poste: "RETRAITE", libelle: "CNPS retraite", salarie: v(d, "cnpsRetraite"), patronal: v(d, "cnpsRetraitePatronal") },
      { poste: "SECURITE_SOCIALE", libelle: "CNPS prestations familiales, maternité, accidents du travail", salarie: 0, patronal: v(d, "cnpsPrestationsFamiliales") + v(d, "cnpsMaternite") + v(d, "cnpsAccidentTravail") },
      { poste: "AUTRES_ORGANISMES", libelle: "CMU", salarie: v(d, "cmuSalarial"), patronal: v(d, "cmuPatronal") },
      { poste: "TAXES_SALAIRES", libelle: "Taxe d'apprentissage et formation professionnelle (FDFP)", salarie: 0, patronal: v(d, "taxeApprentissage") + v(d, "formationProfessionnelle") },
    ];
  }
  parts = parts.filter((p) => p.salarie || p.patronal);
  const ecartSalarie = Math.round(b.employeeSocials - parts.reduce((s, p) => s + p.salarie, 0));
  const ecartPatronal = Math.round(b.employerSocials - parts.reduce((s, p) => s + p.patronal, 0));
  const detaille = parts.length > 0;
  // Sans détail (bulletin ancien, autre pays) ou en cas d'écart d'arrondi : le reste va en sécurité sociale.
  if (ecartSalarie || ecartPatronal) {
    const i = parts.findIndex((p) => p.poste === "SECURITE_SOCIALE");
    if (i >= 0) parts[i] = { ...parts[i], salarie: parts[i].salarie + ecartSalarie, patronal: parts[i].patronal + ecartPatronal };
    else parts.push({ poste: "SECURITE_SOCIALE", libelle: "Cotisations sociales", salarie: ecartSalarie, patronal: ecartPatronal });
  }
  return { parts, ecartSalarie, ecartPatronal, detaille };
}

type RetenueBulletin = { source?: string; montant: number };
const retenuesDe = (b: BulletinPaie) => (Array.isArray(b.retenues) ? (b.retenues as RetenueBulletin[]) : []);

/**
 * Écriture des salaires d'une période. Débit : salaires bruts, charges sociales patronales, taxes patronales sur salaires.
 * Crédit : chaque organisme (salarial + patronal), impôts retenus, taxes à payer, avances, oppositions, net à payer
 * (global ou par salarié avec son compte de tiers).
 */
export function ecritureSalaires(bulletins: BulletinPaie[], periode: string, comptes: ComptesDossier, cp: ParametresPaieCompta, tiersParSalarie: Record<string, string> = {}) {
  const r = (n: number) => Math.round(n);
  const avertissements: string[] = [];
  const somme = (f: (b: BulletinPaie) => number) => r(bulletins.reduce((t, b) => t + f(b), 0));
  const brut = somme((b) => b.grossSalary), impots = somme((b) => b.taxes);
  const parPoste: Record<PosteSocial, { libelles: Set<string>; salarie: number; patronal: number }> = { RETRAITE: { libelles: new Set(), salarie: 0, patronal: 0 }, SECURITE_SOCIALE: { libelles: new Set(), salarie: 0, patronal: 0 }, AUTRES_ORGANISMES: { libelles: new Set(), salarie: 0, patronal: 0 }, TAXES_SALAIRES: { libelles: new Set(), salarie: 0, patronal: 0 } };
  let nonDetailles = 0;
  for (const b of bulletins) {
    const vent = ventilerCotisations(b);
    if (!vent.detaille) nonDetailles++;
    for (const p of vent.parts) { parPoste[p.poste].salarie += p.salarie; parPoste[p.poste].patronal += p.patronal; parPoste[p.poste].libelles.add(p.libelle); }
  }
  if (nonDetailles) avertissements.push(`${nonDetailles} bulletin(s) sans détail des cotisations : leurs cotisations sont portées en sécurité sociale.`);
  const avances = somme((b) => retenuesDe(b).filter((x) => x.source === "AVANCE").reduce((t, x) => t + x.montant, 0));
  const oppositions = somme((b) => retenuesDe(b).filter((x) => x.source !== "AVANCE").reduce((t, x) => t + x.montant, 0));
  const k = cp.comptes;
  const lib = (s: string) => `${s} ${periode}`;
  const chargesSociales = r(parPoste.RETRAITE.patronal + parPoste.SECURITE_SOCIALE.patronal + parPoste.AUTRES_ORGANISMES.patronal);
  const taxes = r(parPoste.TAXES_SALAIRES.patronal + parPoste.TAXES_SALAIRES.salarie);
  const lignes: Ligne[] = [{ compte: comptes.salaires, libelle: lib("Salaires bruts"), debit: brut, credit: 0 }];
  if (cp.detail) {
    if (chargesSociales) lignes.push({ compte: comptes.chargesSociales, libelle: lib("Charges sociales patronales"), debit: chargesSociales, credit: 0 });
    if (taxes) lignes.push({ compte: k.taxesSalairesCharge, libelle: lib([...parPoste.TAXES_SALAIRES.libelles].join(", ") || "Taxes sur salaires"), debit: taxes, credit: 0 });
    const credit = (poste: PosteSocial, compte: string) => { const m = r(parPoste[poste].salarie + parPoste[poste].patronal); if (m) lignes.push({ compte, libelle: lib([...parPoste[poste].libelles].join(", ") || LIBELLES_POSTES[poste]), debit: 0, credit: m }); };
    credit("RETRAITE", k.retraite); credit("SECURITE_SOCIALE", k.securiteSociale); credit("AUTRES_ORGANISMES", k.autresOrganismes); credit("TAXES_SALAIRES", k.taxesSalairesDette);
  } else {
    const patronales = somme((b) => b.employerSocials), salariales = somme((b) => b.employeeSocials);
    if (patronales) lignes.push({ compte: comptes.chargesSociales, libelle: lib("Charges sociales patronales"), debit: patronales, credit: 0 });
    if (patronales + salariales) lignes.push({ compte: comptes.organismesSociaux, libelle: lib("Cotisations sociales"), debit: 0, credit: patronales + salariales });
  }
  if (impots) lignes.push({ compte: comptes.impotsSalaires, libelle: lib("Impôts retenus sur salaires"), debit: 0, credit: impots });
  if (avances) lignes.push({ compte: k.avances, libelle: lib("Remboursement d'avances et acomptes"), debit: 0, credit: avances });
  if (oppositions) lignes.push({ compte: k.oppositions, libelle: lib("Saisies, cessions et retenues diverses"), debit: 0, credit: oppositions });
  // Net à payer : solde de l'écriture, global ou ventilé par salarié (arrondis absorbés sur le dernier).
  const totalDebit = lignes.reduce((t, l) => t + l.debit, 0), totalCredit = lignes.reduce((t, l) => t + l.credit, 0);
  const net = r(totalDebit - totalCredit);
  const netBulletins = somme((b) => b.netAPayer ?? b.netSalary);
  if (Math.abs(net - netBulletins) > bulletins.length) avertissements.push(`Net comptable (${net.toLocaleString("fr-FR")}) différent du net à payer des bulletins (${netBulletins.toLocaleString("fr-FR")}) : avantages en nature ou éléments non soumis à vérifier.`);
  if (cp.parSalarie && bulletins.length) {
    let reste = net;
    bulletins.forEach((b, i) => {
      const m = i === bulletins.length - 1 ? reste : r(b.netAPayer ?? b.netSalary);
      reste -= m;
      if (m) lignes.push({ compte: comptes.personnel, tiersId: tiersParSalarie[b.employeeId] ?? null, libelle: `Net à payer ${b.nom} ${periode}`, debit: m < 0 ? -m : 0, credit: m > 0 ? m : 0 });
    });
  } else if (net) lignes.push({ compte: comptes.personnel, libelle: lib("Rémunérations dues"), debit: net < 0 ? -net : 0, credit: net > 0 ? net : 0 });
  const postes = Object.fromEntries((Object.keys(parPoste) as PosteSocial[]).map((p) => [p, { libelle: [...parPoste[p].libelles].join(", ") || LIBELLES_POSTES[p], montant: r(parPoste[p].salarie + parPoste[p].patronal) }]));
  return { lignes: lignes.filter((l) => l.debit || l.credit), totaux: { brut, impots, chargesSociales, taxes, avances, oppositions, net }, postes: postes as Record<PosteSocial, { libelle: string; montant: number }>, avertissements };
}

/** Compte de trésorerie selon le mode de règlement du salarié. */
export function compteTresorerie(mode: string | null, comptes: ComptesDossier, cp: ParametresPaieCompta) {
  if (mode === "ESPECES") return comptes.caisse;
  if (mode && ["WAVE", "ORANGE_MONEY", "FREE_MONEY"].includes(mode)) return cp.comptes.mobileMoney;
  return comptes.banque;
}
export const journalDe = (compte: string) => (compte.startsWith("57") ? "CA" : "BQ");

/** Règlements des salaires : une écriture par date et compte de trésorerie (D net à payer / C trésorerie). */
export function groupesReglement(payes: { id: string; employeeId: string; nom: string; montant: number; mode: string | null; date: Date }[], comptes: ComptesDossier, cp: ParametresPaieCompta) {
  const g = new Map<string, { date: string; compte: string; lignes: typeof payes }>();
  for (const p of payes.filter((x) => x.montant > 0)) {
    const date = p.date.toISOString().slice(0, 10), compte = compteTresorerie(p.mode, comptes, cp), cle = `${date}|${compte}`;
    g.set(cle, { date, compte, lignes: [...(g.get(cle)?.lignes ?? []), p] });
  }
  return [...g.values()];
}

export function ecritureReglement(groupe: { compte: string; lignes: { employeeId: string; nom: string; montant: number }[] }, periode: string, comptes: ComptesDossier, cp: ParametresPaieCompta, tiersParSalarie: Record<string, string> = {}): Ligne[] {
  const total = groupe.lignes.reduce((t, l) => t + Math.round(l.montant), 0);
  const debits: Ligne[] = cp.parSalarie
    ? groupe.lignes.map((l) => ({ compte: comptes.personnel, tiersId: tiersParSalarie[l.employeeId] ?? null, libelle: `Salaire ${periode} ${l.nom}`, debit: Math.round(l.montant), credit: 0 }))
    : [{ compte: comptes.personnel, libelle: `Salaires ${periode} (${groupe.lignes.length} salarié${groupe.lignes.length > 1 ? "s" : ""})`, debit: total, credit: 0 }];
  return [...debits, { compte: groupe.compte, libelle: `Paiement des salaires ${periode}`, debit: 0, credit: total }];
}

/** Versement d'un acompte, d'une avance ou d'un prêt : D avances au personnel / C trésorerie. */
export function ecritureAvance(a: { libelle: string; montant: number; nom: string }, compteTreso: string, cp: ParametresPaieCompta): Ligne[] {
  return [{ compte: cp.comptes.avances, libelle: `${a.libelle} ${a.nom}`, debit: Math.round(a.montant), credit: 0 }, { compte: compteTreso, libelle: `${a.libelle} ${a.nom}`, debit: 0, credit: Math.round(a.montant) }];
}

/** Reversement à un organisme ou à l'administration : D dette / C trésorerie. */
export function compteDuPoste(poste: PosteSocial | "IMPOTS", comptes: ComptesDossier, cp: ParametresPaieCompta) {
  return poste === "IMPOTS" ? comptes.impotsSalaires : poste === "RETRAITE" ? cp.comptes.retraite : poste === "SECURITE_SOCIALE" ? cp.comptes.securiteSociale : poste === "AUTRES_ORGANISMES" ? cp.comptes.autresOrganismes : cp.comptes.taxesSalairesDette;
}
export function ecritureReversement(poste: PosteSocial | "IMPOTS", libelle: string, montant: number, compteTreso: string, comptes: ComptesDossier, cp: ParametresPaieCompta): Ligne[] {
  const m = Math.round(montant);
  return [{ compte: compteDuPoste(poste, comptes, cp), libelle, debit: m, credit: 0 }, { compte: compteTreso, libelle, debit: 0, credit: m }];
}
