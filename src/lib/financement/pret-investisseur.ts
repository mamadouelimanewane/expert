// Diagnostic « prêt pour un investisseur » : où en est l'entreprise face à ce qu'un fonds, une banque d'affaires
// ou la BRVM (programme ELITE, troisième compartiment) examinent. Le score sert à prioriser le travail ; il n'est
// pas une notation et ne préjuge pas de la décision d'un investisseur.

export type AxeDiagnostic = "JURIDIQUE" | "COMPTES" | "GOUVERNANCE" | "PILOTAGE" | "CONFORMITE" | "PROJET";

export type QuestionDiagnostic = { cle: string; axe: AxeDiagnostic; libelle: string; poids: number; conseil: string };

export const QUESTIONS_DIAGNOSTIC: QuestionDiagnostic[] = [
  { cle: "FORME_SA", axe: "JURIDIQUE", poids: 2, libelle: "La société est une SA (ou prête à se transformer en SA)", conseil: "Une introduction en bourse suppose une société anonyme : beaucoup de PME sont des SARL et doivent d'abord se transformer." },
  { cle: "CAPITAL_CLAIR", axe: "JURIDIQUE", poids: 2, libelle: "Table de capitalisation à jour, sans ambiguïté sur les associés", conseil: "Mettre à jour le registre des associés et les cessions de parts ; un investisseur veut savoir exactement qui détient quoi." },
  { cle: "PACTE", axe: "JURIDIQUE", poids: 1, libelle: "Statuts et, le cas échéant, pacte d'associés adaptés à l'entrée d'un tiers", conseil: "Prévoir les clauses d'agrément, de sortie et de gouvernance avant la négociation." },
  { cle: "COMPTES_3ANS", axe: "COMPTES", poids: 3, libelle: "Trois exercices d'états financiers déposés", conseil: "Reconstituer et déposer les exercices manquants ; c'est la première demande de tout financeur." },
  { cle: "COMPTES_ASSURES", axe: "COMPTES", poids: 3, libelle: "Comptes certifiés par un commissaire aux comptes ou visés par un expert-comptable", conseil: "Faire certifier ou viser les comptes ; la mission de visa est disponible dans Cabinet 360 pour la Côte d'Ivoire." },
  { cle: "SITUATION_RECENTE", axe: "COMPTES", poids: 2, libelle: "Situation intermédiaire de moins de six mois disponible", conseil: "Produire une situation semestrielle ou trimestrielle ; la clôture en continu de Cabinet 360 la rend rapide." },
  { cle: "CONSEIL", axe: "GOUVERNANCE", poids: 2, libelle: "Organe de gouvernance réuni régulièrement (conseil, comité), avec procès-verbaux", conseil: "Instituer un conseil ou un comité consultatif avec au moins un membre indépendant." },
  { cle: "SEPARATION", axe: "GOUVERNANCE", poids: 2, libelle: "Patrimoine du dirigeant séparé de celui de l'entreprise", conseil: "Supprimer les dépenses personnelles en charges et régulariser les comptes courants." },
  { cle: "REPORTING", axe: "PILOTAGE", poids: 2, libelle: "Tableau de bord mensuel (chiffre d'affaires, marge, trésorerie)", conseil: "Mettre en place un reporting mensuel ; c'est ce que l'investisseur recevra après son entrée." },
  { cle: "BUSINESS_PLAN", axe: "PROJET", poids: 3, libelle: "Business plan à trois ou cinq ans, avec prévisions chiffrées", conseil: "Construire le business plan et les prévisions à trois états dans Cabinet 360." },
  { cle: "BESOIN_CHIFFRE", axe: "PROJET", poids: 2, libelle: "Montant recherché et usage des fonds précisément chiffrés", conseil: "Chiffrer le besoin poste par poste et l'effet attendu sur l'activité." },
  { cle: "FISCAL_SOCIAL", axe: "CONFORMITE", poids: 2, libelle: "Attestations de régularité fiscale et sociale à jour", conseil: "Régulariser les arriérés et obtenir les attestations ; un passif caché bloque les audits d'acquisition." },
  { cle: "KYC", axe: "CONFORMITE", poids: 1, libelle: "Identité des dirigeants et bénéficiaires effectifs documentée", conseil: "Rassembler les pièces d'identité et la déclaration des bénéficiaires effectifs." },
  { cle: "ESG", axe: "CONFORMITE", poids: 1, libelle: "Premiers indicateurs sociaux et environnementaux suivis", conseil: "Suivre quelques indicateurs (emplois, part des femmes, énergie) ; les fonds d'impact les demandent." },
  { cle: "SALLE", axe: "PILOTAGE", poids: 1, libelle: "Documents rassemblés dans une salle de données", conseil: "Ouvrir une salle de données Cabinet 360 et y déposer les pièces clés." },
];

export const LIBELLE_AXE: Record<AxeDiagnostic, string> = {
  JURIDIQUE: "Juridique", COMPTES: "Comptes", GOUVERNANCE: "Gouvernance", PILOTAGE: "Pilotage", CONFORMITE: "Conformité", PROJET: "Projet",
};

export type ReponseDiagnostic = "OUI" | "PARTIEL" | "NON";

export function evaluerDiagnostic(reponses: Record<string, ReponseDiagnostic | undefined>) {
  const valeur = (r?: ReponseDiagnostic) => (r === "OUI" ? 1 : r === "PARTIEL" ? 0.5 : 0);
  const axes = new Map<AxeDiagnostic, { obtenu: number; max: number }>();
  let obtenu = 0, max = 0;
  for (const q of QUESTIONS_DIAGNOSTIC) {
    const v = valeur(reponses[q.cle]) * q.poids;
    obtenu += v; max += q.poids;
    const a = axes.get(q.axe) ?? { obtenu: 0, max: 0 };
    a.obtenu += v; a.max += q.poids; axes.set(q.axe, a);
  }
  const score = Math.round((obtenu / max) * 100);
  const priorites = QUESTIONS_DIAGNOSTIC
    .filter((q) => reponses[q.cle] !== "OUI")
    .sort((a, b) => b.poids - a.poids || (reponses[a.cle] === "PARTIEL" ? 1 : -1))
    .slice(0, 6)
    .map((q) => ({ cle: q.cle, axe: q.axe, libelle: q.libelle, conseil: q.conseil }));
  const niveau = score >= 80 ? "PRET" : score >= 55 ? "A_CONSOLIDER" : "A_STRUCTURER";
  return {
    score, niveau,
    axes: [...axes.entries()].map(([axe, a]) => ({ axe, libelle: LIBELLE_AXE[axe], pct: Math.round((a.obtenu / a.max) * 100) })),
    priorites,
    repondues: QUESTIONS_DIAGNOSTIC.filter((q) => reponses[q.cle]).length,
  };
}

/** Pré-remplissage à partir de la fiche du client (forme juridique, commissaire aux comptes). */
export function preRemplir(client: { formeJuridique?: string | null; cacExterne?: string | null }): Record<string, ReponseDiagnostic> {
  const r: Record<string, ReponseDiagnostic> = {};
  const f = (client.formeJuridique ?? "").toLowerCase();
  if (/^s\.?a\.?(\s|$)|anonyme/.test(f)) r.FORME_SA = "OUI";
  else if (f) r.FORME_SA = "NON";
  if (client.cacExterne?.trim()) r.COMPTES_ASSURES = "OUI";
  return r;
}
