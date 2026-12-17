// ─────────────────────────────────────────────────────────────────────────────
// Audit de groupe (ISA 600 révisée) : seuil du groupe, composantes
// significatives, seuils de composante, étendue des travaux et instructions.
// Les pourcentages sont des repères professionnels usuels, modifiables par
// l'auditeur : ils ne remplacent pas son jugement.
// ─────────────────────────────────────────────────────────────────────────────

export type Referentiel = "CA" | "ACTIF" | "RESULTAT";
export type Composante = { nom: string; chiffreAffaires: number; totalActif: number; resultat: number; risqueSignificatif?: boolean; pays?: string | null };
export type Etendue = "AUDIT_COMPLET" | "PROCEDURES_SPECIFIQUES" | "REVUE_ANALYTIQUE";
export type ComposantePlanifiee = Composante & { part: number; significative: boolean; motif: string; seuilComposante: number | null; seuilTravail: number | null; etendue: Etendue };

export const SEUIL_SIGNIFICATIVITE = 15; // % du référentiel au-delà duquel une composante est significative par sa taille
export const ETENDUES: Record<Etendue, string> = {
  AUDIT_COMPLET: "Audit complet des informations financières de la composante",
  PROCEDURES_SPECIFIQUES: "Procédures spécifiques sur les risques identifiés",
  REVUE_ANALYTIQUE: "Procédures analytiques au niveau du groupe",
};

const base = (c: Composante, r: Referentiel) => Math.abs(r === "CA" ? c.chiffreAffaires : r === "ACTIF" ? c.totalActif : c.resultat);

/** Seuil de signification du groupe proposé : 1 % du CA, 1 % de l'actif ou 5 % du résultat. */
export function seuilGroupePropose(composantes: Composante[], r: Referentiel) {
  const total = composantes.reduce((s, c) => s + base(c, r), 0);
  return Math.round(total * (r === "RESULTAT" ? 0.05 : 0.01));
}

export function planifier(composantes: Composante[], p: { referentiel: Referentiel; seuilGroupe: number; seuilSignificativite?: number }) {
  const total = composantes.reduce((s, c) => s + base(c, p.referentiel), 0) || 1;
  const lim = p.seuilSignificativite ?? SEUIL_SIGNIFICATIVITE;
  const plan: ComposantePlanifiee[] = composantes.map((c) => {
    const part = Math.round((base(c, p.referentiel) / total) * 1000) / 10;
    const parTaille = part > lim;
    const parRisque = !!c.risqueSignificatif;
    const significative = parTaille || parRisque;
    // Seuil de composante inférieur au seuil du groupe : 50 % si significative par la taille, 75 % sinon.
    const coef = parTaille ? 0.5 : parRisque ? 0.6 : 0.75;
    const seuilComposante = significative ? Math.round(p.seuilGroupe * coef) : null;
    return {
      ...c, part, significative,
      motif: parTaille ? `${part} % du référentiel (> ${lim} %)` : parRisque ? "Risque important d'anomalies significatives identifié" : `${part} % du référentiel`,
      seuilComposante, seuilTravail: seuilComposante ? Math.round(seuilComposante * 0.75) : null,
      etendue: (parTaille ? "AUDIT_COMPLET" : parRisque ? "PROCEDURES_SPECIFIQUES" : "REVUE_ANALYTIQUE") as Etendue,
    };
  }).sort((a, b) => b.part - a.part);
  const couverture = Math.round(plan.filter((c) => c.etendue === "AUDIT_COMPLET").reduce((s, c) => s + c.part, 0) * 10) / 10;
  const alertes: string[] = [];
  if (couverture < 60) alertes.push(`Les audits complets couvrent ${couverture} % du référentiel : envisagez d'étendre les travaux à d'autres composantes (procédures sur des comptes choisis).`);
  const nonCouvert = plan.filter((c) => c.etendue === "REVUE_ANALYTIQUE").reduce((s, c) => s + c.part, 0);
  if (nonCouvert > 25) alertes.push(`${Math.round(nonCouvert)} % du référentiel n'est couvert que par des procédures analytiques : le risque agrégé doit être évalué.`);
  return { plan, couverture, alertes, seuilAnomaliesNegligeables: Math.round(p.seuilGroupe * 0.05) };
}

/** Instructions types adressées à l'auditeur d'une composante. */
export function instructions(c: ComposantePlanifiee, groupe: { nom: string; exercice: string; seuilGroupe: number; seuilNegligeable: number }) {
  const f = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("fr-FR")} FCFA`);
  return `INSTRUCTIONS D'AUDIT — ${groupe.nom} — exercice ${groupe.exercice}
Composante : ${c.nom}${c.pays ? ` (${c.pays})` : ""}

1. Étendue des travaux : ${ETENDUES[c.etendue]}.
   Motif : ${c.motif}.
2. Seuils : seuil de la composante ${f(c.seuilComposante)} ; seuil de planification ${f(c.seuilTravail)} ; anomalies à remonter au-delà de ${f(groupe.seuilNegligeable)} (seuil du groupe : ${f(groupe.seuilGroupe)}).
3. Référentiel : SYSCOHADA révisé ; normes ISA. Indépendance : confirmez par écrit votre indépendance vis-à-vis du groupe.
4. Points d'attention : transactions intragroupe (rapprochement des soldes réciproques), parties liées, événements postérieurs, continuité d'exploitation${c.risqueSignificatif ? ", et le risque spécifique identifié pour cette composante" : ""}.
5. Livrables attendus : mémorandum de synthèse, liste des anomalies non corrigées, confirmation des soldes intragroupe, lettre d'affirmation de la direction de la composante.
6. Calendrier : à convenir avec l'équipe du groupe ; tout point bloquant est signalé sans délai.
`;
}
