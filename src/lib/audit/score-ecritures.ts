// ─────────────────────────────────────────────────────────────────────────────
// Score de risque de 100 % des écritures (approche « population complète »).
//
// Chaque écriture reçoit des indicateurs explicables (week-end, montant rond,
// proximité de la clôture, couple de comptes rare, montant atypique pour le
// compte, doublon, libellé vague, écriture manuelle de trésorerie). Le score
// sert à orienter les tests de détail : il ne prouve rien, il trie.
// ─────────────────────────────────────────────────────────────────────────────

export type EcritureAuditee = {
  id: string;
  date: string; // AAAA-MM-JJ
  libelle: string;
  montant: number;
  debitCompte: string;
  creditCompte: string;
  source?: string | null;
  /** Date de saisie dans le logiciel (AAAA-MM-JJ ou ISO), si connue. */
  saisieLe?: string | null;
};

export type Indicateur = { code: string; libelle: string; poids: number };
export type EcritureScoree = EcritureAuditee & { score: number; indicateurs: Indicateur[]; cycle: string; assertions: string[] };

export const CYCLES: [RegExp, string][] = [
  [/^7/, "Ventes"], [/^41/, "Ventes"], [/^6[01]/, "Achats"], [/^40/, "Achats"], [/^3/, "Stocks"],
  [/^6[6]|^42|^43/, "Personnel"], [/^2/, "Immobilisations"], [/^5/, "Trésorerie"], [/^44/, "Impôts et taxes"],
  [/^1/, "Capitaux"], [/^6/, "Charges externes"],
];
export function cycleDe(e: Pick<EcritureAuditee, "debitCompte" | "creditCompte">) {
  for (const compte of [e.debitCompte, e.creditCompte]) {
    if (compte.startsWith("5")) continue;
    for (const [re, nom] of CYCLES) if (re.test(compte)) return nom;
  }
  return /^5/.test(e.debitCompte) || /^5/.test(e.creditCompte) ? "Trésorerie" : "Autres";
}

const LIBELLES_VAGUES = /^(divers?|regul(arisation)?|ajustement|correction|ecart|a classer|od|operation diverse|virement|transfert|x+)\b/i;

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function estMontantRond(m: number) {
  const a = Math.abs(Math.round(m));
  return a >= 100_000 && a % 100_000 === 0;
}

export function joursDeLaFin(date: string, finExercice: string) {
  const d = Date.parse(`${date}T00:00:00Z`), f = Date.parse(`${finExercice}T00:00:00Z`);
  return Math.round((d - f) / 86_400_000);
}

/** Écart-type robuste : médiane et écart absolu médian (MAD). */
function statsRobustes(v: number[]) {
  const t = [...v].sort((a, b) => a - b);
  const med = t[Math.floor(t.length / 2)];
  const ecarts = t.map((x) => Math.abs(x - med)).sort((a, b) => a - b);
  const mad = ecarts[Math.floor(ecarts.length / 2)] || 0;
  return { med, mad };
}

// Loi de Benford sur le premier chiffre : P(d) = log10(1 + 1/d).
const BENFORD = [0, ...Array.from({ length: 9 }, (_, i) => Math.log10(1 + 1 / (i + 1)))];
export const premierChiffre = (m: number) => { const a = Math.abs(m); if (!(a >= 1)) return null; return Number(String(Math.floor(a))[0]); };

export type Benford = { effectif: number; ecartMoyen: number; conformite: "CONFORME" | "ACCEPTABLE" | "MARGINALE" | "NON_CONFORME" | "INSUFFISANT"; enExces: number[]; repartition: { chiffre: number; attendu: number; observe: number }[] };

/** Test de Benford sur la population (seuils de Nigrini pour l'écart absolu moyen du 1er chiffre). */
export function testBenford(montants: number[]): Benford {
  const compte = Array(10).fill(0);
  for (const m of montants) { const d = premierChiffre(m); if (d) compte[d]++; }
  const n = compte.reduce((a, b) => a + b, 0);
  const repartition = Array.from({ length: 9 }, (_, i) => ({ chiffre: i + 1, attendu: BENFORD[i + 1], observe: n ? compte[i + 1] / n : 0 }));
  if (n < 300) return { effectif: n, ecartMoyen: 0, conformite: "INSUFFISANT", enExces: [], repartition };
  const ecartMoyen = repartition.reduce((s, r) => s + Math.abs(r.observe - r.attendu), 0) / 9;
  const conformite = ecartMoyen <= 0.006 ? "CONFORME" : ecartMoyen <= 0.012 ? "ACCEPTABLE" : ecartMoyen <= 0.015 ? "MARGINALE" : "NON_CONFORME";
  // Chiffre en excès : écart significatif (test z au seuil de 1 %).
  const enExces = repartition.filter((r) => {
    const z = (Math.abs(r.observe - r.attendu) - 1 / (2 * n)) / Math.sqrt((r.attendu * (1 - r.attendu)) / n);
    return r.observe > r.attendu && z > 2.57;
  }).map((r) => r.chiffre);
  return { effectif: n, ecartMoyen, conformite, enExces, repartition };
}

/** Nombre de jours entre la fin du mois de l'écriture et sa saisie. */
export function retardSaisie(date: string, saisieLe: string) {
  const [a, m] = date.split("-").map(Number);
  const finMois = Date.UTC(a, m, 0);
  const s = Date.parse(saisieLe.length === 10 ? `${saisieLe}T00:00:00Z` : saisieLe);
  if (!Number.isFinite(s) || !Number.isFinite(finMois)) return null;
  return Math.floor((s - finMois) / 86_400_000);
}

export function scorerEcritures(ecritures: EcritureAuditee[], opts: { finExercice: string; seuil?: number }): EcritureScoree[] {
  const seuil = opts.seuil ?? 0;
  const couples = new Map<string, number>();
  const parCompte = new Map<string, number[]>();
  const signatures = new Map<string, number>();
  for (const e of ecritures) {
    const couple = `${e.debitCompte.slice(0, 3)}/${e.creditCompte.slice(0, 3)}`;
    couples.set(couple, (couples.get(couple) ?? 0) + 1);
    const c = e.debitCompte.slice(0, 4);
    { const _l = parCompte.get(c); if (_l) _l.push(e.montant); else parCompte.set(c, [e.montant]); };
    const sig = `${e.date}|${Math.round(e.montant)}|${e.debitCompte}|${e.creditCompte}`;
    signatures.set(sig, (signatures.get(sig) ?? 0) + 1);
  }
  const stats = new Map<string, { med: number; mad: number }>();
  for (const [c, v] of parCompte) if (v.length >= 8) stats.set(c, statsRobustes(v));
  const total = ecritures.length;
  const benford = testBenford(ecritures.map((e) => e.montant));
  const chiffresSuspects = benford.conformite === "NON_CONFORME" || benford.conformite === "MARGINALE" ? new Set(benford.enExces) : new Set<number>();

  return ecritures.map((e) => {
    const ind: Indicateur[] = [];
    const jour = new Date(`${e.date}T00:00:00Z`).getUTCDay();
    if (jour === 0 || jour === 6) ind.push({ code: "WEEKEND", libelle: "Passée un week-end", poids: 10 });
    if (estMontantRond(e.montant)) ind.push({ code: "ROND", libelle: "Montant rond", poids: 10 });
    const j = joursDeLaFin(e.date, opts.finExercice);
    if (j >= -5 && j <= 5) ind.push({ code: "CUTOFF", libelle: `À ${Math.abs(j)} jour(s) de la clôture`, poids: 15 });
    const couple = `${e.debitCompte.slice(0, 3)}/${e.creditCompte.slice(0, 3)}`;
    if (total >= 50 && (couples.get(couple) ?? 0) <= Math.max(1, total * 0.002)) ind.push({ code: "COUPLE_RARE", libelle: `Couple de comptes rare (${couple})`, poids: 20 });
    const s = stats.get(e.debitCompte.slice(0, 4));
    if (s && s.mad > 0) {
      const z = (0.6745 * (e.montant - s.med)) / s.mad;
      if (z > 3.5) ind.push({ code: "ATYPIQUE", libelle: "Montant atypique pour ce compte", poids: 25 });
    }
    const sig = `${e.date}|${Math.round(e.montant)}|${e.debitCompte}|${e.creditCompte}`;
    if ((signatures.get(sig) ?? 0) > 1) ind.push({ code: "DOUBLON", libelle: "Doublon possible (même jour, montant, comptes)", poids: 20 });
    if (!e.libelle?.trim() || LIBELLES_VAGUES.test(sansAccents(e.libelle.trim()))) ind.push({ code: "LIBELLE", libelle: "Libellé vague ou absent", poids: 10 });
    const tresorerie = /^5/.test(e.debitCompte) || /^5/.test(e.creditCompte);
    if (tresorerie && (e.source ?? "").toUpperCase() === "MANUAL") ind.push({ code: "MANUELLE_TRESO", libelle: "Écriture manuelle de trésorerie", poids: 15 });
    if (e.saisieLe) {
      const r = retardSaisie(e.date, e.saisieLe);
      if (r !== null && r > 45) ind.push({ code: "SAISIE_TARDIVE", libelle: `Saisie ${r} jours après la fin du mois`, poids: 15 });
      const apresCloture = joursDeLaFin(e.saisieLe.slice(0, 10), opts.finExercice);
      if (e.date <= opts.finExercice && apresCloture > 0 && apresCloture <= 120 && joursDeLaFin(e.date, opts.finExercice) >= -31) ind.push({ code: "POST_CLOTURE", libelle: "Passée après la clôture sur le dernier mois de l'exercice", poids: 15 });
    }
    { const d = premierChiffre(e.montant); if (d && chiffresSuspects.has(d) && e.montant >= 10_000) ind.push({ code: "BENFORD", libelle: `Premier chiffre « ${d} » en excès dans la population (Benford)`, poids: 5 }); }
    if (seuil > 0 && e.montant >= seuil) ind.push({ code: "SEUIL", libelle: "Supérieure au seuil de signification", poids: 20 });

    const cycle = cycleDe(e);
    const assertions = new Set<string>();
    for (const i of ind) {
      if (i.code === "CUTOFF") assertions.add("Séparation des exercices");
      if (i.code === "DOUBLON" || i.code === "ATYPIQUE" || i.code === "SEUIL") assertions.add(cycle === "Ventes" ? "Réalité" : "Exhaustivité / Réalité");
      if (i.code === "ATYPIQUE" || i.code === "ROND") assertions.add("Évaluation");
      if (i.code === "COUPLE_RARE" || i.code === "LIBELLE") assertions.add("Classement");
      if (i.code === "MANUELLE_TRESO" || i.code === "WEEKEND") assertions.add("Réalité");
      if (i.code === "SAISIE_TARDIVE" || i.code === "POST_CLOTURE") assertions.add("Séparation des exercices");
      if (i.code === "BENFORD") assertions.add("Réalité");
    }
    return { ...e, score: Math.min(100, ind.reduce((t, i) => t + i.poids, 0)), indicateurs: ind, cycle, assertions: [...assertions] };
  }).sort((a, b) => b.score - a.score);
}

/** Carte de chaleur : nombre d'écritures par cycle et tranche de score. */
export function carteChaleur(scorees: EcritureScoree[]) {
  const tranches = ["0-19", "20-39", "40-59", "60+"] as const;
  const carte = new Map<string, Record<(typeof tranches)[number], number> & { montantRisque: number }>();
  for (const e of scorees) {
    const ligne = carte.get(e.cycle) ?? { "0-19": 0, "20-39": 0, "40-59": 0, "60+": 0, montantRisque: 0 };
    const t = e.score >= 60 ? "60+" : e.score >= 40 ? "40-59" : e.score >= 20 ? "20-39" : "0-19";
    ligne[t]++;
    if (e.score >= 40) ligne.montantRisque += e.montant;
    carte.set(e.cycle, ligne);
  }
  return [...carte.entries()].map(([cycle, v]) => ({ cycle, ...v })).sort((a, b) => b.montantRisque - a.montantRisque);
}

/** Lecture d'un export d'écritures (CSV « ; » ou « , », format FEC ou simplifié). */
export function lireCsvEcritures(texte: string): EcritureAuditee[] {
  const lignes = texte.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lignes.length < 2) return [];
  const sep = (lignes[0].match(/;/g)?.length ?? 0) >= (lignes[0].match(/\t/g)?.length ?? 0) ? (lignes[0].includes(";") ? ";" : ",") : "\t";
  const entetes = lignes[0].split(sep).map((h) => sansAccents(h.trim().toLowerCase()));
  const col = (...noms: string[]) => entetes.findIndex((h) => noms.includes(h));
  const iDate = col("ecrituredate", "date"), iLib = col("ecriturelib", "libelle"), iCompte = col("comptenum", "compte"),
    iDebit = col("debit"), iCredit = col("credit"), iNum = col("ecriturenum", "piece", "numero"), iMontant = col("montant"),
    iDebitCompte = col("comptedebit", "debitcompte"), iCreditCompte = col("comptecredit", "creditcompte");
  const nombre = (s: string | undefined) => Number((s ?? "").replace(/\s/g, "").replace(",", ".")) || 0;
  const dateIso = (s: string) => /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? `${s.slice(6)}-${s.slice(3, 5)}-${s.slice(0, 2)}` : s.slice(0, 10);
  const lire = (l: string) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));

  // Format simplifié : une ligne = une écriture (compte débit, compte crédit, montant).
  if (iDebitCompte >= 0 && iCreditCompte >= 0 && iMontant >= 0) {
    return lignes.slice(1).map((l, k) => { const c = lire(l); return { id: c[iNum] || `L${k + 1}`, date: dateIso(c[iDate] ?? ""), libelle: c[iLib] ?? "", montant: nombre(c[iMontant]), debitCompte: c[iDebitCompte], creditCompte: c[iCreditCompte] }; })
      .filter((e) => e.montant > 0 && /^\d{4}-\d{2}-\d{2}$/.test(e.date));
  }
  // Format FEC : plusieurs lignes par écriture, regroupées par numéro.
  if (iCompte < 0 || iDebit < 0 || iCredit < 0 || iNum < 0) return [];
  const groupes = new Map<string, { date: string; libelle: string; debits: [string, number][]; credits: [string, number][] }>();
  for (const l of lignes.slice(1)) {
    const c = lire(l);
    const g = groupes.get(c[iNum]) ?? { date: dateIso(c[iDate] ?? ""), libelle: c[iLib] ?? "", debits: [], credits: [] };
    if (nombre(c[iDebit]) > 0) g.debits.push([c[iCompte], nombre(c[iDebit])]);
    if (nombre(c[iCredit]) > 0) g.credits.push([c[iCompte], nombre(c[iCredit])]);
    groupes.set(c[iNum], g);
  }
  const res: EcritureAuditee[] = [];
  for (const [num, g] of groupes) {
    const principal = (t: [string, number][]) => t.sort((a, b) => b[1] - a[1])[0];
    const d = principal(g.debits), cr = principal(g.credits);
    if (!d || !cr) continue;
    res.push({ id: num, date: g.date, libelle: g.libelle, montant: g.debits.reduce((s, x) => s + x[1], 0), debitCompte: d[0], creditCompte: cr[0] });
  }
  return res.filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date));
}
