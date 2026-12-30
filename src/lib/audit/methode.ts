// Méthode d'audit reliée de bout en bout : seuils (ISA 320) → risques par cycle et assertion (ISA 315) →
// réponses et programme (ISA 330) → anomalies relevées (ISA 450) → conclusion. Les pourcentages proposés sont des
// repères de pratique professionnelle ; le jugement et la documentation restent ceux de l'auditeur.

export type Solde = { compte: string; solde: number };

// ── Cycles SYSCOHADA ────────────────────────────────────────────────────────

export const CYCLES = [
  { cle: "CAPITAUX", libelle: "Capitaux propres", section: "Capitaux propres" },
  { cle: "EMPRUNTS", libelle: "Emprunts et dettes financières", section: "Emprunts et dettes financières" },
  { cle: "PROVISIONS", libelle: "Provisions pour risques et charges", section: "Provisions pour risques" },
  { cle: "IMMOBILISATIONS", libelle: "Immobilisations", section: "Immobilisations" },
  { cle: "STOCKS", libelle: "Stocks", section: "Stocks" },
  { cle: "FOURNISSEURS", libelle: "Fournisseurs", section: "Dettes fournisseurs" },
  { cle: "CLIENTS", libelle: "Clients", section: "Créances clients" },
  { cle: "PERSONNEL", libelle: "Personnel et organismes sociaux", section: "Paie" },
  { cle: "FISCAL", libelle: "État et impôts", section: "Fiscalité" },
  { cle: "AUTRES_TIERS", libelle: "Autres créances et dettes", section: "Autres créances et dettes" },
  { cle: "TRESORERIE", libelle: "Trésorerie", section: "Trésorerie" },
  { cle: "ACHATS", libelle: "Achats et charges externes", section: "Achats et charges" },
  { cle: "VENTES", libelle: "Ventes et produits", section: "Ventes et produits" },
  { cle: "HAO", libelle: "Hors activités ordinaires", section: "Opérations hors activités ordinaires" },
] as const;
export type Cycle = (typeof CYCLES)[number]["cle"];
export const libelleCycle = (c: string) => CYCLES.find((x) => x.cle === c)?.libelle ?? c;

export function cycleDuCompte(compte: string): Cycle {
  const c = compte.replace(/\D/g, "");
  const d2 = c.slice(0, 2), d1 = c[0];
  if (/^1[0-5]/.test(c)) return "CAPITAUX";
  if (/^1[6-8]/.test(c)) return "EMPRUNTS";
  if (d2 === "19") return "PROVISIONS";
  if (d1 === "2") return "IMMOBILISATIONS";
  if (d1 === "3") return "STOCKS";
  if (d2 === "40") return "FOURNISSEURS";
  if (d2 === "41") return "CLIENTS";
  if (d2 === "42" || d2 === "43") return "PERSONNEL";
  if (d2 === "44") return "FISCAL";
  if (d1 === "4") return "AUTRES_TIERS";
  if (d1 === "5") return "TRESORERIE";
  if (d2 === "66") return "PERSONNEL";
  if (d2 === "64" || c.startsWith("695") || d2 === "89") return "FISCAL";
  if (d1 === "6") return "ACHATS";
  if (d1 === "7") return "VENTES";
  return "HAO";
}

// ── Seuils (ISA 320) ────────────────────────────────────────────────────────

export const BASES = {
  RESULTAT: { libelle: "Résultat avant impôt", repere: "≈ 5 %", min: 3, max: 10 },
  CHIFFRE_AFFAIRES: { libelle: "Chiffre d'affaires", repere: "0,5 à 1 %", min: 0.5, max: 2 },
  TOTAL_ACTIF: { libelle: "Total de l'actif", repere: "1 à 2 %", min: 0.5, max: 2 },
  CAPITAUX_PROPRES: { libelle: "Capitaux propres", repere: "1 à 5 %", min: 1, max: 5 },
  CHARGES: { libelle: "Total des charges (entités à but non lucratif)", repere: "0,5 à 2 %", min: 0.5, max: 2 },
} as const;
export type Base = keyof typeof BASES;

/** Agrégats de la balance utilisés comme bases (montants positifs). */
export function agregats(soldes: Solde[]) {
  const s = (f: (c: string) => boolean) => soldes.filter((x) => f(x.compte)).reduce((t, x) => t + x.solde, 0);
  const impot = (c: string) => c.startsWith("89") || c.startsWith("695");
  const resultat = -s((c) => /^[678]/.test(c) && !impot(c));
  const actif = s((c) => /^[23]/.test(c)) + soldes.filter((x) => /^[45]/.test(x.compte) && x.solde > 0).reduce((t, x) => t + x.solde, 0);
  return {
    RESULTAT: Math.round(Math.abs(resultat)), resultatSigne: Math.round(resultat),
    CHIFFRE_AFFAIRES: Math.round(-s((c) => c.startsWith("70"))),
    TOTAL_ACTIF: Math.round(actif),
    CAPITAUX_PROPRES: Math.round(-s((c) => /^1[0-5]/.test(c)) + resultat),
    CHARGES: Math.round(s((c) => c.startsWith("6"))),
  };
}

export type Seuils = { base: Base; montantBase: number; pourcentage: number; pctPlanification: number; pctInsignifiant: number; justification: string };

export function calculerSeuils(s: Seuils) {
  const global = Math.round((s.montantBase * s.pourcentage) / 100);
  const b = BASES[s.base];
  const alertes: string[] = [];
  if (s.pourcentage < b.min || s.pourcentage > b.max) alertes.push(`Pourcentage hors du repère usuel pour cette base (${b.repere}) : justifier le choix.`);
  if (s.pctPlanification < 50 || s.pctPlanification > 85) alertes.push("Seuil de planification habituellement entre 50 % et 85 % du seuil global.");
  if (!s.justification.trim()) alertes.push("Documenter la justification du choix de la base et du pourcentage.");
  if (global <= 0) alertes.push("Base nulle : choisir une autre base.");
  return { global, planification: Math.round((global * s.pctPlanification) / 100), insignifiant: Math.round((global * s.pctInsignifiant) / 100), alertes };
}

// ── Risques et réponses (ISA 315 / 330) ─────────────────────────────────────

export const ASSERTIONS = {
  EXISTENCE: "Existence / réalité", EXHAUSTIVITE: "Exhaustivité", EXACTITUDE: "Exactitude", SEPARATION: "Séparation des exercices",
  EVALUATION: "Évaluation", DROITS: "Droits et obligations", PRESENTATION: "Présentation et informations fournies",
} as const;
export type Assertion = keyof typeof ASSERTIONS;
export type Niveau = "FAIBLE" | "MOYEN" | "ELEVE";

export type RisqueCycle = { cycle: Cycle; risqueInherent: Niveau; risqueControle: Niveau; assertions: Assertion[]; risqueImportant: boolean; commentaire: string };

const N = { FAIBLE: 1, MOYEN: 2, ELEVE: 3 } as const;
export function risqueCombine(r: Pick<RisqueCycle, "risqueInherent" | "risqueControle" | "risqueImportant">): Niveau {
  if (r.risqueImportant) return "ELEVE";
  const p = N[r.risqueInherent] * N[r.risqueControle];
  return p >= 6 ? "ELEVE" : p >= 3 ? "MOYEN" : "FAIBLE";
}

export const REPONSE: Record<Niveau, string> = {
  FAIBLE: "Procédures analytiques de substance et tests de détail limités.",
  MOYEN: "Procédures analytiques et tests de détail sur échantillon ; tests des contrôles si l'on s'appuie sur eux.",
  ELEVE: "Tests de détail étendus, en fin d'exercice, par un membre expérimenté ; procédures spécifiques au risque (ISA 330 §21).",
};

/** Bibliothèque de procédures par cycle et assertion (à adapter au dossier). */
const P: Partial<Record<Cycle, Partial<Record<Assertion, string[]>>>> = {
  TRESORERIE: { EXISTENCE: ["Obtenir les confirmations bancaires de tous les comptes, y compris clos dans l'exercice.", "Assister ou faire procéder à l'inventaire de la caisse à la clôture."], EXACTITUDE: ["Contrôler les rapprochements bancaires à la clôture et le dénouement des suspens."], SEPARATION: ["Examiner les virements internes et les chèques émis en fin d'exercice."] },
  CLIENTS: { EXISTENCE: ["Circulariser un échantillon de clients ; procédures alternatives sur les non-réponses."], EVALUATION: ["Analyser la balance âgée et apprécier les dépréciations des créances douteuses.", "Examiner les encaissements postérieurs à la clôture."], SEPARATION: ["Tester la séparation des ventes sur les dernières et premières livraisons."] },
  VENTES: { EXHAUSTIVITE: ["Rapprocher les bons de livraison des factures sur un échantillon.", "Procédure analytique du chiffre d'affaires par mois et par produit."], EXISTENCE: ["Rapprocher un échantillon de factures des commandes, livraisons et encaissements."], SEPARATION: ["Contrôler les avoirs émis après la clôture."] },
  STOCKS: { EXISTENCE: ["Assister à l'inventaire physique et réaliser des comptages par sondage."], EVALUATION: ["Contrôler le calcul du coût unitaire et la valeur nette de réalisation.", "Identifier les articles lents ou obsolètes et apprécier la dépréciation."], DROITS: ["Vérifier les stocks détenus pour compte de tiers ou chez des tiers."] },
  FOURNISSEURS: { EXHAUSTIVITE: ["Rechercher les passifs non comptabilisés : décaissements et factures postérieurs à la clôture.", "Circulariser les principaux fournisseurs, y compris à solde nul."], SEPARATION: ["Tester la séparation des achats sur les dernières réceptions."] },
  ACHATS: { EXISTENCE: ["Rapprocher un échantillon de charges des pièces justificatives et des services rendus."], EXACTITUDE: ["Procédure analytique des charges par nature, comparaison N-1 et budget."] },
  IMMOBILISATIONS: { EXISTENCE: ["Vérifier physiquement un échantillon d'immobilisations acquises."], DROITS: ["Examiner les titres de propriété et les contrats de crédit-bail."], EVALUATION: ["Recalculer les amortissements et apprécier les indices de perte de valeur."] },
  PERSONNEL: { EXACTITUDE: ["Rapprocher le livre de paie de la comptabilité et des déclarations sociales.", "Recalculer un échantillon de bulletins."], EXISTENCE: ["Vérifier l'existence d'un échantillon de salariés (contrat, présence)."], EXHAUSTIVITE: ["Contrôler les provisions pour congés payés et indemnités de fin de carrière."] },
  FISCAL: { EXACTITUDE: ["Rapprocher les déclarations fiscales de la comptabilité.", "Recalculer l'impôt sur le résultat et le minimum d'imposition."], EXHAUSTIVITE: ["Examiner les avis de vérification et contentieux fiscaux en cours."] },
  CAPITAUX: { DROITS: ["Rapprocher le capital des statuts et des procès-verbaux."], PRESENTATION: ["Vérifier l'affectation du résultat N-1 conforme à la décision d'assemblée.", "Contrôler la situation des capitaux propres au regard de la moitié du capital social."] },
  EMPRUNTS: { EXISTENCE: ["Confirmer les emprunts auprès des banques et rapprocher des tableaux d'amortissement."], PRESENTATION: ["Vérifier le classement à moins et plus d'un an et les garanties données."] },
  PROVISIONS: { EXHAUSTIVITE: ["Interroger les avocats sur les litiges en cours.", "Examiner les procès-verbaux et la correspondance postérieure."], EVALUATION: ["Apprécier les hypothèses retenues pour chaque provision."] },
  AUTRES_TIERS: { EXISTENCE: ["Justifier les soldes significatifs des comptes de tiers divers et des comptes d'attente."] },
  HAO: { PRESENTATION: ["Vérifier le caractère hors activités ordinaires et la justification des opérations."] },
};

export function proceduresProposees(r: RisqueCycle): { assertion: Assertion; description: string }[] {
  const lib = P[r.cycle] ?? {};
  const assertions = r.assertions.length ? r.assertions : (Object.keys(lib) as Assertion[]);
  const res = assertions.flatMap((a) => (lib[a] ?? []).map((description) => ({ assertion: a, description })));
  const niveau = risqueCombine(r);
  if (niveau !== "FAIBLE") res.push({ assertion: assertions[0] ?? "EXACTITUDE", description: `Procédure analytique de substance du cycle ${libelleCycle(r.cycle)} avec explication des écarts significatifs.` });
  if (r.risqueImportant) res.push({ assertion: assertions[0] ?? "EXISTENCE", description: "Procédures spécifiques au risque important identifié, documentées séparément." });
  return res;
}

// ── Anomalies (ISA 450) ─────────────────────────────────────────────────────

export type LigneAjustement = { compte: string; debit: number; credit: number };
export type Anomalie = { id: string; cycle: Cycle; libelle: string; montant: number; type: "FACTUELLE" | "JUGEMENT" | "EXTRAPOLEE"; corrigee: boolean; ajustement: LigneAjustement[] };

/** Synthèse des anomalies relevées au regard des seuils ; l'incidence sur l'opinion reste à apprécier (ISA 705). */
export function syntheseAnomalies(anomalies: Anomalie[], seuils: { global: number; planification: number; insignifiant: number }) {
  const retenues = anomalies.filter((a) => Math.abs(a.montant) > seuils.insignifiant);
  const nonCorrigees = retenues.filter((a) => !a.corrigee);
  const cumul = nonCorrigees.reduce((s, a) => s + a.montant, 0);
  const absolu = nonCorrigees.reduce((s, a) => s + Math.abs(a.montant), 0);
  const parCycle = CYCLES.map((c) => ({ cycle: c.cle, libelle: c.libelle, montant: nonCorrigees.filter((a) => a.cycle === c.cle).reduce((s, a) => s + a.montant, 0) })).filter((x) => x.montant !== 0);
  let appreciation: string;
  if (Math.abs(cumul) > seuils.global || absolu > seuils.global) appreciation = "Les anomalies non corrigées dépassent le seuil de signification : demander la correction ; à défaut, apprécier l'incidence sur l'opinion (ISA 705).";
  else if (absolu > seuils.planification) appreciation = "Les anomalies non corrigées approchent le seuil : réévaluer le risque d'anomalies non détectées et, au besoin, étendre les procédures (ISA 450 §6).";
  else appreciation = "Les anomalies non corrigées restent sous le seuil de planification ; les communiquer à la direction et les mentionner dans la lettre d'affirmation.";
  return { retenues: retenues.length, ignorees: anomalies.length - retenues.length, nonCorrigees: nonCorrigees.length, cumul: Math.round(cumul), absolu: Math.round(absolu), parCycle, appreciation };
}

// ── Feuilles maîtresses ─────────────────────────────────────────────────────

export function feuillesMaitresses(o: { n: Solde[]; n1: Solde[]; anomalies: Anomalie[]; seuilPlanification: number }) {
  const ajust = new Map<string, number>();
  for (const a of o.anomalies.filter((x) => !x.corrigee)) for (const l of a.ajustement) ajust.set(l.compte, (ajust.get(l.compte) ?? 0) + (l.debit || 0) - (l.credit || 0));
  const comptes = new Set([...o.n.map((x) => x.compte), ...o.n1.map((x) => x.compte), ...ajust.keys()]);
  const mN = new Map(o.n.map((x) => [x.compte, x.solde])), mN1 = new Map(o.n1.map((x) => [x.compte, x.solde]));
  const lignes = [...comptes].sort().map((compte) => {
    const n = mN.get(compte) ?? 0, n1 = mN1.get(compte) ?? 0, aj = ajust.get(compte) ?? 0;
    return { compte, cycle: cycleDuCompte(compte), n: Math.round(n), n1: Math.round(n1), variation: Math.round(n - n1), variationPct: n1 ? Math.round(((n - n1) / Math.abs(n1)) * 100) : null, ajustement: Math.round(aj), nAjuste: Math.round(n + aj) };
  });
  return CYCLES.map((c) => {
    const l = lignes.filter((x) => x.cycle === c.cle);
    const tot = (k: "n" | "n1" | "ajustement" | "nAjuste") => l.reduce((s, x) => s + x[k], 0);
    const total = { n: tot("n"), n1: tot("n1"), ajustement: tot("ajustement"), nAjuste: tot("nAjuste") };
    return { cycle: c.cle, libelle: c.libelle, lignes: l, total, significatif: Math.abs(total.n) >= o.seuilPlanification, variationAExpliquer: l.filter((x) => Math.abs(x.variation) >= o.seuilPlanification).map((x) => x.compte) };
  }).filter((c) => c.lignes.length);
}

// ── Revue, signatures et verrouillage (ISA 220 / 230) ───────────────────────

export type Signature = { niveau: "PREPARATION" | "REVUE" | "SIGNATURE"; parId: string; parNom: string; le: string };
export const NIVEAUX_SIGNATURE = { PREPARATION: "Préparé (collaborateur)", REVUE: "Revu (chef de mission)", SIGNATURE: "Approuvé et signé (associé)" } as const;

export function bloquantsSignature(o: { seuilsFixes: boolean; risquesEvalues: boolean; conclusion: boolean; commentairesOuverts: number; sectionsNonRevues: number; echantillonsNonRevus: number; signatures: Signature[]; niveau: Signature["niveau"]; userId: string; role: string }) {
  const b: string[] = [];
  const a = (n: Signature["niveau"]) => o.signatures.find((s) => s.niveau === n);
  if (o.niveau === "REVUE") {
    if (!a("PREPARATION")) b.push("Le dossier doit d'abord être signé par le préparateur.");
    if (a("PREPARATION")?.parId === o.userId) b.push("Le préparateur ne peut pas revoir son propre dossier.");
    if (!["ADMIN", "EXPERT"].includes(o.role)) b.push("La revue est réservée à un expert ou un associé.");
  }
  if (o.niveau === "SIGNATURE") {
    if (!a("REVUE")) b.push("Le dossier doit d'abord être revu.");
    if (!["ADMIN", "EXPERT"].includes(o.role)) b.push("La signature est réservée à l'associé.");
    if (!o.seuilsFixes) b.push("Seuils de signification non documentés.");
    if (!o.risquesEvalues) b.push("Évaluation des risques non documentée.");
    if (!o.conclusion) b.push("Conclusion de la mission non rédigée.");
    if (o.commentairesOuverts) b.push(`${o.commentairesOuverts} note(s) de revue encore ouverte(s).`);
    if (o.sectionsNonRevues) b.push(`${o.sectionsNonRevues} section(s) du programme non revue(s).`);
    if (o.echantillonsNonRevus) b.push(`${o.echantillonsNonRevus} échantillon(s) non revu(s).`);
  }
  if (a(o.niveau)) b.push("Ce niveau est déjà signé.");
  return b;
}

// ── Budget d'heures ─────────────────────────────────────────────────────────

export const PHASES = { PLANIFICATION: "Planification", INTERIM: "Intérim", FINAL: "Final", REVUE: "Revue et rapport" } as const;
export const NIVEAUX = { ASSOCIE: "Associé", MANAGER: "Chef de mission", COLLABORATEUR: "Collaborateur" } as const;
export type Phase = keyof typeof PHASES;
export type NiveauEquipe = keyof typeof NIVEAUX;
export const niveauDuRole = (role: string): NiveauEquipe => (role === "ADMIN" ? "ASSOCIE" : role === "EXPERT" ? "MANAGER" : "COLLABORATEUR");

export function suiviBudget(budget: Partial<Record<Phase, Partial<Record<NiveauEquipe, number>>>>, reel: Partial<Record<NiveauEquipe, number>>) {
  const niveaux = Object.keys(NIVEAUX) as NiveauEquipe[];
  const prevu = Object.fromEntries(niveaux.map((n) => [n, (Object.keys(PHASES) as Phase[]).reduce((s, p) => s + (budget[p]?.[n] ?? 0), 0)])) as Record<NiveauEquipe, number>;
  const lignes = niveaux.map((n) => { const r = Math.round((reel[n] ?? 0) * 10) / 10, p = prevu[n]; return { niveau: n, libelle: NIVEAUX[n], prevu: p, reel: r, consommation: p ? Math.round((r / p) * 100) : r ? 999 : 0 }; });
  const tp = lignes.reduce((s, l) => s + l.prevu, 0), tr = lignes.reduce((s, l) => s + l.reel, 0);
  const conso = tp ? Math.round((tr / tp) * 100) : tr ? 999 : 0;
  return { lignes, prevu: tp, reel: Math.round(tr * 10) / 10, consommation: conso, alerte: conso >= 100 ? "Budget dépassé : documenter les causes et, le cas échéant, revoir les honoraires." : conso >= 80 ? "80 % du budget consommé : faire le point sur le reste à faire." : null };
}
