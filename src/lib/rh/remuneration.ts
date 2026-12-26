// Rémunération variable et émoluments du cabinet : moteur de règles entièrement paramétrable. Fonctions pures.
//
// Deux familles de régimes :
// - PRIMES : primes des collaborateurs (et des associés salariés). Chaque règle s'appuie sur un indicateur (heures
//   facturables, honoraires encaissés du portefeuille, objectif, ancienneté, critère saisi à la main…) et un mode de calcul
//   (montant fixe, pourcentage ou montant par unité, barème par paliers, prime de seuil, prime sur objectif, part d'une
//   enveloppe), avec conditions, plafonds, planchers, prorata de présence et arrondi.
// - REPARTITION_ASSOCIES : partage d'un résultat distribuable entre associés selon des clés pondérées (parts, égalitaire,
//   production, encaissements, apport de clientèle, critère saisi…), minimum garanti, déduction des prélèvements.
import { z } from "zod";

export const INDICATEURS = {
  HEURES_TOTALES: { libelle: "Heures saisies", monetaire: false, unite: "h" },
  HEURES_FACTURABLES: { libelle: "Heures facturables", monetaire: false, unite: "h" },
  TAUX_CHARGEABILITE: { libelle: "Taux de temps facturable", monetaire: false, unite: "%" },
  ATTEINTE_OBJECTIF_HEURES: { libelle: "Atteinte de l'objectif d'heures facturables", monetaire: false, unite: "%" },
  PRODUCTION_VALORISEE: { libelle: "Production valorisée (heures facturables × taux de vente)", monetaire: true, unite: "F" },
  HONORAIRES_FACTURES: { libelle: "Honoraires facturés du portefeuille", monetaire: true, unite: "F" },
  HONORAIRES_ENCAISSES: { libelle: "Honoraires encaissés du portefeuille", monetaire: true, unite: "F" },
  CLIENTS_PORTEFEUILLE: { libelle: "Clients du portefeuille", monetaire: false, unite: "clients" },
  NOUVEAUX_CLIENTS: { libelle: "Nouveaux clients du portefeuille", monetaire: false, unite: "clients" },
  SALAIRE_BRUT_PERIODE: { libelle: "Salaire brut de la période", monetaire: true, unite: "F" },
  ANCIENNETE_ANNEES: { libelle: "Ancienneté", monetaire: false, unite: "ans" },
  JOURS_ABSENCE: { libelle: "Jours d'absence de la période", monetaire: false, unite: "j" },
  NOTE_EVALUATION: { libelle: "Note du dernier entretien d'évaluation", monetaire: false, unite: "pts" },
  ATTEINTE_OBJECTIFS_EVALUATION: { libelle: "Atteinte des objectifs fixés en entretien", monetaire: false, unite: "%" },
  HEURES_FORMATION: { libelle: "Heures de formation réalisées", monetaire: false, unite: "h" },
  PARTS_ASSOCIE: { libelle: "Parts de l'associé", monetaire: false, unite: "parts" },
  EGALITAIRE: { libelle: "Égalitaire (1 par bénéficiaire)", monetaire: false, unite: "" },
} as const;
export type CleIndicateur = keyof typeof INDICATEURS;
/** Un indicateur est une clé standard ou « MANUEL:cle » pour un critère saisi au moment du calcul. */
export const estIndicateur = (x: string) => x in INDICATEURS || /^MANUEL:[a-z0-9_-]{1,30}$/i.test(x);

const indicateur = z.string().refine(estIndicateur, "Indicateur inconnu.");
const montant = z.number().finite().min(0).max(1e13);
export const conditionSchema = z.object({ indicateur, operateur: z.enum([">=", ">", "<=", "<", "="]), valeur: z.number().finite() });
export type Condition = z.infer<typeof conditionSchema>;

export const regleSchema = z.object({
  id: z.string().max(40),
  libelle: z.string().trim().min(1).max(120),
  indicateur,
  mode: z.enum(["FIXE", "TAUX", "PALIERS", "SEUIL", "OBJECTIF", "PART_ENVELOPPE"]),
  /** FIXE, SEUIL : montant. OBJECTIF : montant cible à 100 %. */
  montant: montant.optional(),
  /** TAUX et PALIERS : POURCENT (de l'indicateur, s'il est monétaire) ou PAR_UNITE (montant par heure, par client…). */
  unite: z.enum(["POURCENT", "PAR_UNITE", "MONTANT"]).optional(),
  coefficient: z.number().finite().min(0).max(1e9).optional(),
  paliers: z.array(z.object({ seuil: z.number().finite(), valeur: z.number().finite().min(0) })).max(20).optional(),
  /** Barème par tranches (chaque tranche à son taux) ou global (le palier atteint s'applique à toute la base). */
  marginal: z.boolean().optional(),
  seuil: z.number().finite().optional(),
  /** OBJECTIF : objectif fixe, ou objectif d'heures propre à chacun (paramètres). */
  objectif: z.number().finite().min(0).optional(),
  objectifIndividuel: z.boolean().optional(),
  declenchement: z.number().min(0).max(1000).optional(),
  plafondAtteinte: z.number().min(0).max(1000).optional(),
  /** PART_ENVELOPPE : part de l'enveloppe répartie par cette règle (%), pondération de l'indicateur. */
  partEnveloppe: z.number().min(0).max(100).optional(),
  conditions: z.array(conditionSchema).max(10).optional(),
  plafond: montant.optional(),
  plancher: montant.optional(),
});
export type Regle = z.infer<typeof regleSchema>;

export const definitionSchema = z.object({
  periodicite: z.enum(["MENSUELLE", "TRIMESTRIELLE", "SEMESTRIELLE", "ANNUELLE", "LIBRE"]).default("ANNUELLE"),
  beneficiaires: z.object({ mode: z.enum(["TOUS", "LISTE", "ROLES", "ASSOCIES", "SALARIES"]), userIds: z.array(z.string()).max(500).default([]), roles: z.array(z.string()).max(10).default([]) }).default({ mode: "SALARIES", userIds: [], roles: [] }),
  indicateursManuels: z.array(z.object({ cle: z.string().regex(/^[a-z0-9_-]{1,30}$/i), libelle: z.string().max(80) })).max(20).default([]),
  enveloppe: z.object({ mode: z.enum(["AUCUNE", "FIXE", "POURCENT_CABINET", "SAISIE"]), base: z.enum(["HONORAIRES_ENCAISSES", "HONORAIRES_FACTURES"]).default("HONORAIRES_ENCAISSES"), taux: z.number().min(0).max(100).default(0), montant: montant.default(0), plafonnerLesPrimes: z.boolean().default(false) }).default({ mode: "AUCUNE", base: "HONORAIRES_ENCAISSES", taux: 0, montant: 0, plafonnerLesPrimes: false }),
  regles: z.array(regleSchema).max(40).default([]),
  conditionsGlobales: z.array(conditionSchema).max(10).default([]),
  plafondMontant: montant.nullable().default(null),
  plafondPctSalaire: z.number().min(0).max(10000).nullable().default(null),
  plancher: montant.nullable().default(null),
  prorataPresence: z.boolean().default(true),
  exclurePeriodeEssai: z.boolean().default(true),
  arrondi: z.number().int().min(0).max(100000).default(0),
  /** Répartition entre associés. */
  repartition: z.object({
    cles: z.array(z.object({ indicateur, poids: z.number().min(0).max(100) })).max(10).default([]),
    deduirePrelevements: z.boolean().default(true),
    minimumGaranti: z.record(z.string(), montant).default({}),
    plafondParAssocie: montant.nullable().default(null),
  }).default({ cles: [], deduirePrelevements: true, minimumGaranti: {}, plafondParAssocie: null }),
});
export type Definition = z.infer<typeof definitionSchema>;

export type Beneficiaire = {
  userId: string; nom: string;
  indicateurs: Record<string, number>;
  /** Part de la période où la personne était présente (entrée ou sortie en cours de période), entre 0 et 1. */
  presence: number;
  enPeriodeEssai: boolean;
  prelevements?: number;
};
export type LigneCalcul = { regleId: string; libelle: string; indicateur: string; base: number | null; detail: string; montant: number };
export type ResultatBeneficiaire = { userId: string; nom: string; indicateurs: Record<string, number>; lignes: LigneCalcul[]; brut: number; total: number; notes: string[]; prelevements?: number; solde?: number };

const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const libelleIndicateur = (cle: string, def: Definition) => (cle in INDICATEURS ? INDICATEURS[cle as CleIndicateur].libelle : def.indicateursManuels.find((m) => `MANUEL:${m.cle}` === cle)?.libelle ?? cle.replace(/^MANUEL:/, ""));
const estMonetaire = (cle: string) => cle in INDICATEURS && INDICATEURS[cle as CleIndicateur].monetaire;
const valeur = (b: Beneficiaire, cle: string) => (cle === "EGALITAIRE" ? 1 : b.indicateurs[cle] ?? 0);

export function conditionRemplie(c: Condition, b: Beneficiaire) {
  const v = valeur(b, c.indicateur);
  return c.operateur === ">=" ? v >= c.valeur : c.operateur === ">" ? v > c.valeur : c.operateur === "<=" ? v <= c.valeur : c.operateur === "<" ? v < c.valeur : v === c.valeur;
}

/** Application d'un coefficient selon l'unité : pourcentage de la base, montant par unité ou montant fixe. */
function appliquer(base: number, coef: number, unite: Regle["unite"]) {
  return unite === "MONTANT" ? coef : unite === "POURCENT" ? (base * coef) / 100 : base * coef;
}

/** Barème : par tranches (chaque tranche à sa valeur) ou global (valeur du palier atteint sur toute la base). */
export function bareme(base: number, paliers: { seuil: number; valeur: number }[], unite: Regle["unite"], marginal: boolean) {
  const p = [...paliers].sort((a, b) => a.seuil - b.seuil);
  if (!p.length) return 0;
  if (!marginal || unite === "MONTANT") {
    const atteint = p.filter((x) => base >= x.seuil).at(-1);
    return atteint ? appliquer(base, atteint.valeur, unite) : 0;
  }
  let total = 0;
  for (let i = 0; i < p.length; i++) {
    const bas = p[i].seuil, haut = i + 1 < p.length ? p[i + 1].seuil : Infinity;
    if (base <= bas) break;
    total += appliquer(Math.min(base, haut) - bas, p[i].valeur, unite);
  }
  return total;
}

/** Montant d'une règle (hors part d'enveloppe) et explication du calcul. */
export function calculerRegle(r: Regle, b: Beneficiaire, objectifIndividuel?: number): { montant: number; base: number | null; detail: string } {
  const base = valeur(b, r.indicateur);
  const unite = r.unite ?? (estMonetaire(r.indicateur) ? "POURCENT" : "PAR_UNITE");
  const u = unite === "POURCENT" ? " %" : unite === "PAR_UNITE" ? " par unité" : "";
  let m = 0, detail = "";
  switch (r.mode) {
    case "FIXE": m = r.montant ?? 0; detail = `montant fixe ${f(m)}`; break;
    case "TAUX": m = appliquer(base, r.coefficient ?? 0, unite); detail = `${f(base)} × ${r.coefficient ?? 0}${u}`; break;
    case "PALIERS": m = bareme(base, r.paliers ?? [], unite, !!r.marginal); detail = `barème ${r.marginal ? "par tranches" : "global"} appliqué à ${f(base)}`; break;
    case "SEUIL": m = base >= (r.seuil ?? 0) ? r.montant ?? 0 : 0; detail = base >= (r.seuil ?? 0) ? `seuil ${f(r.seuil ?? 0)} atteint (${f(base)})` : `seuil ${f(r.seuil ?? 0)} non atteint (${f(base)})`; break;
    case "OBJECTIF": {
      const obj = r.objectifIndividuel ? objectifIndividuel ?? 0 : r.objectif ?? 0;
      if (!obj) { detail = "aucun objectif défini"; break; }
      let atteinte = (base / obj) * 100;
      if (atteinte < (r.declenchement ?? 0)) { detail = `atteinte ${Math.round(atteinte)} % sous le seuil de déclenchement de ${r.declenchement} %`; break; }
      if (r.plafondAtteinte) atteinte = Math.min(atteinte, r.plafondAtteinte);
      m = ((r.montant ?? 0) * atteinte) / 100;
      detail = `objectif ${f(obj)}, réalisé ${f(base)} : atteinte retenue ${Math.round(atteinte)} % de ${f(r.montant ?? 0)}`;
      break;
    }
    case "PART_ENVELOPPE": detail = "part d'enveloppe"; break;
  }
  if (r.plancher != null && m > 0 && m < r.plancher) { m = r.plancher; detail += ` ; plancher ${f(r.plancher)}`; }
  if (r.plafond != null && m > r.plafond) { m = r.plafond; detail += ` ; plafond ${f(r.plafond)}`; }
  return { montant: m, base: r.mode === "FIXE" ? null : base, detail };
}

export type Contexte = { enveloppe: number | null; objectifs: Record<string, number>; resultatDistribuable?: number };

/** Calcul d'un régime de primes pour une période. */
export function calculerPrimes(def: Definition, beneficiaires: Beneficiaire[], ctx: Contexte) {
  const avertissements: string[] = [];
  const res: ResultatBeneficiaire[] = beneficiaires.map((b) => ({ userId: b.userId, nom: b.nom, indicateurs: b.indicateurs, lignes: [], brut: 0, total: 0, notes: [] }));
  const eligibles = new Set<string>();
  beneficiaires.forEach((b, i) => {
    const r = res[i];
    if (def.exclurePeriodeEssai && b.enPeriodeEssai) { r.notes.push("Exclu : en période d'essai."); return; }
    const echec = def.conditionsGlobales.find((c) => !conditionRemplie(c, b));
    if (echec) { r.notes.push(`Condition non remplie : ${libelleIndicateur(echec.indicateur, def)} ${echec.operateur} ${echec.valeur} (valeur ${f(valeur(b, echec.indicateur))}).`); return; }
    eligibles.add(b.userId);
    for (const regle of def.regles) {
      if (regle.mode === "PART_ENVELOPPE") continue;
      const ko = (regle.conditions ?? []).find((c) => !conditionRemplie(c, b));
      if (ko) { r.lignes.push({ regleId: regle.id, libelle: regle.libelle, indicateur: regle.indicateur, base: valeur(b, regle.indicateur), detail: `condition non remplie (${libelleIndicateur(ko.indicateur, def)} ${ko.operateur} ${ko.valeur})`, montant: 0 }); continue; }
      const c = calculerRegle(regle, b, ctx.objectifs[b.userId]);
      r.lignes.push({ regleId: regle.id, libelle: regle.libelle, indicateur: regle.indicateur, base: c.base, detail: c.detail, montant: c.montant });
    }
  });

  // Enveloppe : plafonne éventuellement les primes calculées, puis le reste (ou la part prévue) est réparti par les règles « part d'enveloppe ».
  const env = ctx.enveloppe;
  const sommeHorsParts = () => res.reduce((s, r) => s + r.lignes.reduce((t, l) => t + l.montant, 0), 0);
  if (env != null && def.enveloppe.plafonnerLesPrimes) {
    const s = sommeHorsParts();
    if (s > env && s > 0) {
      const k = env / s;
      for (const r of res) for (const l of r.lignes) { l.montant *= k; l.detail += ` ; réduit à ${Math.round(k * 100)} % pour tenir l'enveloppe`; }
      avertissements.push(`Primes calculées (${f(s)}) supérieures à l'enveloppe (${f(env)}) : réduites proportionnellement.`);
    }
  }
  const parts = def.regles.filter((r) => r.mode === "PART_ENVELOPPE");
  if (parts.length) {
    if (env == null) avertissements.push("Règles « part d'enveloppe » sans enveloppe définie : rien n'est réparti.");
    else {
      const reste = Math.max(0, env - sommeHorsParts());
      for (const regle of parts) {
        const enveloppeRegle = (reste * (regle.partEnveloppe ?? 100)) / 100;
        const poids = beneficiaires.map((b) => (eligibles.has(b.userId) && (regle.conditions ?? []).every((c) => conditionRemplie(c, b)) ? Math.max(0, valeur(b, regle.indicateur)) * (b.presence || 0) : 0));
        const total = poids.reduce((s, x) => s + x, 0);
        beneficiaires.forEach((b, i) => {
          if (!eligibles.has(b.userId)) return;
          const m = total ? (enveloppeRegle * poids[i]) / total : 0;
          res[i].lignes.push({ regleId: regle.id, libelle: regle.libelle, indicateur: regle.indicateur, base: valeur(b, regle.indicateur), detail: total ? `${Math.round((poids[i] / total) * 1000) / 10} % de ${f(enveloppeRegle)} (au prorata de ${libelleIndicateur(regle.indicateur, def).toLowerCase()})` : "aucune valeur à répartir", montant: m });
        });
      }
    }
  }

  // Par bénéficiaire : prorata de présence, plafonds, plancher, arrondi.
  beneficiaires.forEach((b, i) => {
    const r = res[i];
    let brut = r.lignes.reduce((s, l) => s + l.montant, 0);
    const hasPart = parts.length > 0;
    if (def.prorataPresence && b.presence < 1 && brut > 0) {
      // Les parts d'enveloppe intègrent déjà la présence dans leur pondération.
      const horsParts = r.lignes.filter((l) => !parts.some((p) => p.id === l.regleId)).reduce((s, l) => s + l.montant, 0);
      const reduit = horsParts * (1 - b.presence);
      brut -= reduit;
      if (reduit > 0) r.notes.push(`Prorata de présence ${Math.round(b.presence * 100)} %${hasPart ? " (hors parts d'enveloppe)" : ""}.`);
    }
    r.brut = brut;
    let total = brut;
    if (def.plancher != null && total > 0 && total < def.plancher) { total = def.plancher; r.notes.push(`Plancher de ${f(def.plancher)} appliqué.`); }
    if (def.plafondMontant != null && total > def.plafondMontant) { total = def.plafondMontant; r.notes.push(`Plafond de ${f(def.plafondMontant)} appliqué.`); }
    const sal = b.indicateurs.SALAIRE_BRUT_PERIODE ?? 0;
    if (def.plafondPctSalaire != null && sal > 0 && total > (sal * def.plafondPctSalaire) / 100) { total = (sal * def.plafondPctSalaire) / 100; r.notes.push(`Plafond de ${def.plafondPctSalaire} % du salaire de la période appliqué.`); }
    if (def.arrondi > 0) total = Math.round(total / def.arrondi) * def.arrondi;
    r.total = Math.round(total);
  });
  return { resultats: res, total: res.reduce((s, r) => s + r.total, 0), enveloppe: env, avertissements };
}

/** Répartition d'un résultat distribuable entre associés selon des clés pondérées. */
export function calculerRepartition(def: Definition, associes: Beneficiaire[], ctx: Contexte) {
  const avertissements: string[] = [];
  const distribuable = ctx.resultatDistribuable ?? ctx.enveloppe ?? 0;
  const cles = def.repartition.cles.filter((c) => c.poids > 0);
  const poidsTotal = cles.reduce((s, c) => s + c.poids, 0);
  if (!cles.length || !poidsTotal) avertissements.push("Aucune clé de répartition pondérée : partage égalitaire appliqué.");
  const parts = associes.map(() => 0);
  const lignes: LigneCalcul[][] = associes.map(() => []);
  const clesEff = cles.length && poidsTotal ? cles : [{ indicateur: "EGALITAIRE", poids: 100 }];
  const poidsEff = clesEff.reduce((s, c) => s + c.poids, 0);
  for (const c of clesEff) {
    const masse = (distribuable * c.poids) / poidsEff;
    let vals = associes.map((a) => Math.max(0, valeur(a, c.indicateur)));
    let somme = vals.reduce((s, v) => s + v, 0);
    let egal = false;
    if (!somme) { vals = associes.map(() => 1); somme = associes.length; egal = true; avertissements.push(`Clé « ${libelleIndicateur(c.indicateur, def)} » sans valeur : sa part est répartie à égalité.`); }
    associes.forEach((a, i) => {
      const m = somme ? (masse * vals[i]) / somme : 0;
      parts[i] += m;
      lignes[i].push({ regleId: c.indicateur, libelle: `${libelleIndicateur(c.indicateur, def)} (${Math.round((c.poids / poidsEff) * 1000) / 10} % du résultat)`, indicateur: c.indicateur, base: egal ? null : valeur(a, c.indicateur), detail: `${Math.round((vals[i] / somme) * 1000) / 10} % de ${f(masse)}`, montant: m });
    });
  }
  // Minimum garanti : complément prélevé sur les autres associés au prorata de leur part.
  const minimum = def.repartition.minimumGaranti;
  const complements = associes.map((a, i) => Math.max(0, (minimum[a.userId] ?? 0) - parts[i]));
  const totalComplement = complements.reduce((s, x) => s + x, 0);
  if (totalComplement > 0) {
    const base = associes.reduce((s, _a, i) => s + (complements[i] ? 0 : parts[i]), 0);
    associes.forEach((_a, i) => {
      if (complements[i]) { parts[i] += complements[i]; lignes[i].push({ regleId: "MINIMUM", libelle: "Complément au minimum garanti", indicateur: "", base: null, detail: `minimum ${f(minimum[associes[i].userId])}`, montant: complements[i] }); }
      else if (base > 0) { const r = (totalComplement * parts[i]) / base; parts[i] -= r; lignes[i].push({ regleId: "MINIMUM", libelle: "Contribution aux minimums garantis", indicateur: "", base: null, detail: `au prorata de la part`, montant: -r }); }
    });
  }
  const plafond = def.repartition.plafondParAssocie;
  const res: ResultatBeneficiaire[] = associes.map((a, i) => {
    let total = parts[i];
    const notes: string[] = [];
    if (plafond != null && total > plafond) { notes.push(`Plafond de ${f(plafond)} appliqué : ${f(total - plafond)} non distribué.`); total = plafond; }
    if (def.arrondi > 0) total = Math.round(total / def.arrondi) * def.arrondi;
    const prelevements = def.repartition.deduirePrelevements ? Math.round(a.prelevements ?? 0) : 0;
    return { userId: a.userId, nom: a.nom, indicateurs: a.indicateurs, lignes: lignes[i], brut: parts[i], total: Math.round(total), notes, prelevements, solde: Math.round(total) - prelevements };
  });
  res.forEach((r) => { if ((r.solde ?? 0) < 0) r.notes.push(`Prélèvements supérieurs à la part : ${f(-(r.solde ?? 0))} à régulariser.`); });
  return { resultats: res, total: res.reduce((s, r) => s + r.total, 0), enveloppe: distribuable, avertissements };
}

/** Modèles prêts à adapter. */
export const MODELES_PLANS: { cle: string; nom: string; type: "PRIMES" | "REPARTITION_ASSOCIES"; description: string; definition: Partial<Definition> }[] = [
  { cle: "objectif-heures", nom: "Prime sur objectif d'heures facturables", type: "PRIMES", description: "Montant cible versé au prorata de l'atteinte de l'objectif individuel, à partir de 80 %, plafonné à 120 %.", definition: { periodicite: "ANNUELLE", regles: [{ id: "r1", libelle: "Objectif d'heures facturables", indicateur: "HEURES_FACTURABLES", mode: "OBJECTIF", objectifIndividuel: true, montant: 500000, declenchement: 80, plafondAtteinte: 120 }] } },
  { cle: "portefeuille", nom: "Commission sur encaissements du portefeuille", type: "PRIMES", description: "Barème par tranches sur les honoraires encaissés des clients suivis, sous condition d'un taux de temps facturable minimal.", definition: { periodicite: "TRIMESTRIELLE", regles: [{ id: "r1", libelle: "Commission sur encaissements", indicateur: "HONORAIRES_ENCAISSES", mode: "PALIERS", unite: "POURCENT", marginal: true, paliers: [{ seuil: 0, valeur: 0 }, { seuil: 5000000, valeur: 2 }, { seuil: 15000000, valeur: 3 }], conditions: [{ indicateur: "TAUX_CHARGEABILITE", operateur: ">=", valeur: 60 }] }] } },
  { cle: "interessement", nom: "Intéressement collectif", type: "PRIMES", description: "Enveloppe égale à un pourcentage des honoraires encaissés par le cabinet, répartie moitié au prorata des heures facturables, moitié selon une note d'évaluation.", definition: { periodicite: "ANNUELLE", enveloppe: { mode: "POURCENT_CABINET", base: "HONORAIRES_ENCAISSES", taux: 3, montant: 0, plafonnerLesPrimes: false }, indicateursManuels: [{ cle: "evaluation", libelle: "Note d'évaluation (sur 5)" }], regles: [{ id: "r1", libelle: "Part production", indicateur: "HEURES_FACTURABLES", mode: "PART_ENVELOPPE", partEnveloppe: 50 }, { id: "r2", libelle: "Part évaluation", indicateur: "MANUEL:evaluation", mode: "PART_ENVELOPPE", partEnveloppe: 100 }] } },
  { cle: "anciennete", nom: "Prime d'ancienneté", type: "PRIMES", description: "Pourcentage du salaire de la période selon l'ancienneté (barème à adapter à la convention collective).", definition: { periodicite: "MENSUELLE", regles: [{ id: "r1", libelle: "Ancienneté", indicateur: "ANCIENNETE_ANNEES", mode: "PALIERS", unite: "MONTANT", paliers: [{ seuil: 2, valeur: 0 }] }] } },
  { cle: "lockstep", nom: "Associés : à égalité", type: "REPARTITION_ASSOCIES", description: "Partage égalitaire du résultat distribuable.", definition: { periodicite: "ANNUELLE", repartition: { cles: [{ indicateur: "EGALITAIRE", poids: 100 }], deduirePrelevements: true, minimumGaranti: {}, plafondParAssocie: null } } },
  { cle: "parts", nom: "Associés : au prorata des parts", type: "REPARTITION_ASSOCIES", description: "Partage selon les parts détenues par chaque associé.", definition: { periodicite: "ANNUELLE", repartition: { cles: [{ indicateur: "PARTS_ASSOCIE", poids: 100 }], deduirePrelevements: true, minimumGaranti: {}, plafondParAssocie: null } } },
  { cle: "hybride", nom: "Associés : mixte parts, production et clientèle", type: "REPARTITION_ASSOCIES", description: "40 % selon les parts, 30 % selon les encaissements du portefeuille, 20 % selon les heures facturables, 10 % selon les nouveaux clients apportés.", definition: { periodicite: "ANNUELLE", repartition: { cles: [{ indicateur: "PARTS_ASSOCIE", poids: 40 }, { indicateur: "HONORAIRES_ENCAISSES", poids: 30 }, { indicateur: "HEURES_FACTURABLES", poids: 20 }, { indicateur: "NOUVEAUX_CLIENTS", poids: 10 }], deduirePrelevements: true, minimumGaranti: {}, plafondParAssocie: null } } },
];
