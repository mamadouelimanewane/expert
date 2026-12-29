// Mission de visa des états financiers (Côte d'Ivoire).
//
// Les sociétés qui ne sont pas soumises à la certification d'un commissaire aux comptes font viser leurs états
// financiers par un expert-comptable inscrit à l'Ordre avant le dépôt (annexe fiscale 2016, art. 24) ; sur la
// plateforme e-liasse de la DGI, la validation de l'expert-comptable vaut visa. Le programme ci-dessous est une
// trame de travail du cabinet : il se complète avec les diligences fixées par l'Ordre (OECCI), sans s'y substituer.

export const SOURCES_VISA = [
  { libelle: "CMS — Côte d'Ivoire : annexe fiscale 2016 (visa préalable)", url: "https://cms.law/fr/fra/legal-updates/cote-d-ivoire-principales-dispositions-de-l-annexe-fiscale-de-la-loi-de-finances-pour-2016" },
  { libelle: "Abidjan.net — dépôt par e-liasse, la validation vaut visa", url: "https://news.abidjan.net/h/631202.html" },
  { libelle: "Fraternité Matin — annexe fiscale 2026, l'OECCI rappelle la mission de visa", url: "https://www.fratmat.info/article/2639750/economie/annexe-fiscale-2026-nouvelles-regles-nouveaux-enjeux-pour-les-entreprises" },
];

export type EtatControle = "A_FAIRE" | "OK" | "ANOMALIE" | "SANS_OBJET";
export type ControleVisa = { cle: string; cycle: string; libelle: string; aide: string };

export const PROGRAMME_VISA: ControleVisa[] = [
  { cle: "BALANCE", cycle: "Ensemble", libelle: "Balance équilibrée et concordante avec le grand livre", aide: "Totaux débit et crédit égaux ; soldes de la balance identiques à ceux du grand livre." },
  { cle: "LIASSE_BALANCE", cycle: "Ensemble", libelle: "Concordance liasse fiscale – balance", aide: "Chaque poste du bilan et du compte de résultat se rattache aux comptes de la balance." },
  { cle: "A_NOUVEAUX", cycle: "Ensemble", libelle: "À-nouveaux conformes au bilan de clôture précédent", aide: "Capitaux propres d'ouverture = capitaux propres de clôture N-1 après affectation." },
  { cle: "TRESORERIE", cycle: "Trésorerie", libelle: "Rapprochements bancaires à la clôture", aide: "Un état de rapprochement par compte, suspens justifiés ; caisse non créditrice." },
  { cle: "IMMOBILISATIONS", cycle: "Immobilisations", libelle: "Tableau des immobilisations et des amortissements", aide: "Acquisitions et cessions justifiées, dotations recalculées, plus ou moins-values." },
  { cle: "STOCKS", cycle: "Stocks", libelle: "Inventaire physique et valorisation des stocks", aide: "État d'inventaire signé, méthode de valorisation constante, dépréciations." },
  { cle: "CLIENTS", cycle: "Ventes et clients", libelle: "Comptes clients lettrés et créances douteuses provisionnées", aide: "Balance âgée revue, provisions justifiées, chiffre d'affaires rapproché des déclarations de TVA." },
  { cle: "FOURNISSEURS", cycle: "Achats et fournisseurs", libelle: "Comptes fournisseurs lettrés, charges à payer", aide: "Soldes débiteurs anormaux expliqués ; factures non parvenues comptabilisées." },
  { cle: "PERSONNEL", cycle: "Personnel", libelle: "Salaires et charges sociales rapprochés des déclarations", aide: "Masse salariale = déclarations CNPS et ITS ; dettes sociales de clôture." },
  { cle: "FISCAL", cycle: "Impôts", libelle: "Impôts et taxes : TVA, impôt sur le résultat, minimum forfaitaire", aide: "TVA collectée et déductible rapprochée des déclarations ; impôt sur le résultat recalculé." },
  { cle: "CAPITAUX_PROPRES", cycle: "Capitaux propres", libelle: "Capitaux propres et continuité d'exploitation", aide: "Capitaux propres inférieurs à la moitié du capital social : formalités de l'Acte uniforme à signaler." },
  { cle: "NOTES", cycle: "Annexes", libelle: "Notes annexes et tableau des flux de trésorerie", aide: "Notes requises présentes et chiffrées ; tableau des flux cohérent avec la variation de trésorerie." },
  { cle: "BENEFICIAIRES", cycle: "Dépôt", libelle: "Déclaration des bénéficiaires effectifs jointe", aide: "Exigence de la loi de finances 2026 : déclaration à jour jointe au dépôt." },
  { cle: "DEPOT", cycle: "Dépôt", libelle: "Dépôt sur e-liasse dans le délai", aide: "Validation de l'expert-comptable sur la plateforme et accusé de dépôt archivé." },
];

export type PointVisa = { id: string; texte: string; gravite: "MINEUR" | "SIGNIFICATIF" | "BLOQUANT"; resolu: boolean; reponse?: string };

export function avancementVisa(controles: Record<string, { etat: EtatControle }> | null | undefined, points: PointVisa[] | null | undefined) {
  const c = controles ?? {};
  const faits = PROGRAMME_VISA.filter((p) => c[p.cle] && c[p.cle].etat !== "A_FAIRE").length;
  const anomalies = PROGRAMME_VISA.filter((p) => c[p.cle]?.etat === "ANOMALIE").length;
  const ouverts = (points ?? []).filter((p) => !p.resolu);
  const bloquants = ouverts.filter((p) => p.gravite === "BLOQUANT").length;
  return {
    faits, total: PROGRAMME_VISA.length,
    pct: Math.round((faits / PROGRAMME_VISA.length) * 100),
    anomalies, pointsOuverts: ouverts.length, bloquants,
    peutViser: faits === PROGRAMME_VISA.length && bloquants === 0 && anomalies === 0,
  };
}

/** Raisons qui empêchent d'émettre l'attestation. */
export function obstaclesVisa(controles: Record<string, { etat: EtatControle }> | null | undefined, points: PointVisa[] | null | undefined): string[] {
  const a = avancementVisa(controles, points);
  const r: string[] = [];
  if (a.faits < a.total) r.push(`${a.total - a.faits} contrôle(s) du programme restent à faire.`);
  if (a.anomalies) r.push(`${a.anomalies} contrôle(s) en anomalie : corriger ou documenter avant de viser.`);
  if (a.bloquants) r.push(`${a.bloquants} point(s) bloquant(s) non résolu(s).`);
  return r;
}

export function texteAttestation(o: { cabinet: string; expert: string; entite: string; exercice: number; conclusion: string; date: string }) {
  return [
    `Attestation de visa des états financiers — exercice ${o.exercice}`,
    "",
    `Nous, ${o.cabinet}, représenté par ${o.expert}, expert-comptable inscrit au tableau de l'Ordre des experts-comptables de Côte d'Ivoire,`,
    `avons procédé aux diligences de la mission de visa des états financiers de ${o.entite} pour l'exercice ${o.exercice}.`,
    "",
    o.conclusion.trim(),
    "",
    `Fait le ${o.date}.`,
  ].join("\n");
}

export const CONCLUSION_PAR_DEFAUT = "Sur la base de nos travaux, nous n'avons pas relevé d'élément de nature à remettre en cause la concordance des états financiers avec la comptabilité ni leur conformité au référentiel SYSCOHADA révisé dans leur présentation.";
