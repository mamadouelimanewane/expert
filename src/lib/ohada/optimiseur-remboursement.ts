export type TypeScenarioRemboursement =
  | "ANNUITES_CONSTANTES"
  | "AMORTISSEMENT_CONSTANT"
  | "DIFFERE_PARTIEL";

export interface InputOptimiseurRemboursement {
  capitalXOF: number;
  tauxAnnuelPourcent: number;
  dureeMois: number;
  differeMois: number;
  ebeAnnuelXOF: number;
}

export interface LigneEcheancierOptimise {
  mois: number;
  capitalRestantDebutXOF: number;
  interetXOF: number;
  amortissementXOF: number;
  mensualiteXOF: number;
  capitalRestantFinXOF: number;
}

export interface ScenarioRemboursementEvalue {
  type: TypeScenarioRemboursement;
  libelle: string;
  totalInteretsXOF: number;
  coutTotalXOF: number;
  mensualiteMaxXOF: number;
  mensualiteMinXOF: number;
  dscrMoyen: number;
  dscrMin: number;
  echeances: LigneEcheancierOptimise[];
}

export interface ResultatOptimiseurRemboursement {
  scenarios: ScenarioRemboursementEvalue[];
  scenarioRecommande: TypeScenarioRemboursement;
  economieInteretsMaxXOF: number;
  commentaireStrategique: string;
}

function construireAnnuitesConstantes(
  capital: number,
  tauxMensuel: number,
  dureeMois: number
): LigneEcheancierOptimise[] {
  if (capital <= 0 || dureeMois <= 0) return [];
  const mensualiteExacte =
    tauxMensuel === 0
      ? capital / dureeMois
      : (capital * tauxMensuel) / (1 - Math.pow(1 + tauxMensuel, -dureeMois));

  const lignes: LigneEcheancierOptimise[] = [];
  let restant = capital;

  for (let m = 1; m <= dureeMois; m++) {
    const interet = Math.round(restant * tauxMensuel);
    const amortissement =
      m === dureeMois ? Math.round(restant) : Math.round(mensualiteExacte - interet);
    const mensualite = amortissement + interet;
    const fin = Math.max(0, Math.round(restant - amortissement));
    lignes.push({
      mois: m,
      capitalRestantDebutXOF: Math.round(restant),
      interetXOF: interet,
      amortissementXOF: amortissement,
      mensualiteXOF: mensualite,
      capitalRestantFinXOF: fin,
    });
    restant = fin;
  }
  return lignes;
}

function construireAmortissementConstant(
  capital: number,
  tauxMensuel: number,
  dureeMois: number
): LigneEcheancierOptimise[] {
  if (capital <= 0 || dureeMois <= 0) return [];
  const amortissementFixe = capital / dureeMois;
  const lignes: LigneEcheancierOptimise[] = [];
  let restant = capital;

  for (let m = 1; m <= dureeMois; m++) {
    const interet = Math.round(restant * tauxMensuel);
    const amortissement =
      m === dureeMois ? Math.round(restant) : Math.round(amortissementFixe);
    const mensualite = amortissement + interet;
    const fin = Math.max(0, Math.round(restant - amortissement));
    lignes.push({
      mois: m,
      capitalRestantDebutXOF: Math.round(restant),
      interetXOF: interet,
      amortissementXOF: amortissement,
      mensualiteXOF: mensualite,
      capitalRestantFinXOF: fin,
    });
    restant = fin;
  }
  return lignes;
}

function construireDifferePartiel(
  capital: number,
  tauxMensuel: number,
  dureeMois: number,
  differeMois: number
): LigneEcheancierOptimise[] {
  if (capital <= 0 || dureeMois <= 0) return [];
  const differe = Math.max(0, Math.min(dureeMois - 1, Math.round(differeMois)));
  const dureeAmort = dureeMois - differe;
  const mensualitePhase2 =
    tauxMensuel === 0
      ? capital / dureeAmort
      : (capital * tauxMensuel) / (1 - Math.pow(1 + tauxMensuel, -dureeAmort));

  const lignes: LigneEcheancierOptimise[] = [];
  let restant = capital;

  for (let m = 1; m <= dureeMois; m++) {
    const interet = Math.round(restant * tauxMensuel);
    if (m <= differe) {
      lignes.push({
        mois: m,
        capitalRestantDebutXOF: Math.round(restant),
        interetXOF: interet,
        amortissementXOF: 0,
        mensualiteXOF: interet,
        capitalRestantFinXOF: Math.round(restant),
      });
    } else {
      const amortissement =
        m === dureeMois ? Math.round(restant) : Math.round(mensualitePhase2 - interet);
      const mensualite = amortissement + interet;
      const fin = Math.max(0, Math.round(restant - amortissement));
      lignes.push({
        mois: m,
        capitalRestantDebutXOF: Math.round(restant),
        interetXOF: interet,
        amortissementXOF: amortissement,
        mensualiteXOF: mensualite,
        capitalRestantFinXOF: fin,
      });
      restant = fin;
    }
  }
  return lignes;
}

function synthetiserScenario(
  type: TypeScenarioRemboursement,
  libelle: string,
  capital: number,
  echeances: LigneEcheancierOptimise[],
  ebeMensuel: number
): ScenarioRemboursementEvalue {
  const totalInteretsXOF = echeances.reduce((acc, e) => acc + e.interetXOF, 0);
  const mensualites = echeances.map((e) => e.mensualiteXOF);
  const mensualiteMaxXOF = mensualites.length ? Math.max(...mensualites) : 0;
  const mensualiteMinXOF = mensualites.length ? Math.min(...mensualites) : 0;
  const mensualiteMoy =
    mensualites.length > 0
      ? mensualites.reduce((a, b) => a + b, 0) / mensualites.length
      : 0;

  const dscrMoyen = mensualiteMoy > 0 ? Number((ebeMensuel / mensualiteMoy).toFixed(2)) : 0;
  const dscrMin =
    mensualiteMaxXOF > 0 ? Number((ebeMensuel / mensualiteMaxXOF).toFixed(2)) : 0;

  return {
    type,
    libelle,
    totalInteretsXOF,
    coutTotalXOF: capital + totalInteretsXOF,
    mensualiteMaxXOF,
    mensualiteMinXOF,
    dscrMoyen,
    dscrMin,
    echeances,
  };
}

export function optimiserPlanRemboursement(
  input: InputOptimiseurRemboursement
): ResultatOptimiseurRemboursement {
  const capital = Math.max(0, Math.round(input.capitalXOF));
  const dureeMois = Math.max(1, Math.round(input.dureeMois));
  const tauxMensuel = Math.max(0, input.tauxAnnuelPourcent) / 100 / 12;
  const ebeMensuel = Math.max(0, input.ebeAnnuelXOF) / 12;

  const s1 = synthetiserScenario(
    "ANNUITES_CONSTANTES",
    "Annuités constantes (mensualité fixe)",
    capital,
    construireAnnuitesConstantes(capital, tauxMensuel, dureeMois),
    ebeMensuel
  );

  const s2 = synthetiserScenario(
    "AMORTISSEMENT_CONSTANT",
    "Amortissement constant (mensualité dégressive)",
    capital,
    construireAmortissementConstant(capital, tauxMensuel, dureeMois),
    ebeMensuel
  );

  const s3 = synthetiserScenario(
    "DIFFERE_PARTIEL",
    `Différé partiel (${Math.max(0, Math.min(dureeMois - 1, Math.round(input.differeMois)))} mois intérêts seuls)`,
    capital,
    construireDifferePartiel(capital, tauxMensuel, dureeMois, input.differeMois),
    ebeMensuel
  );

  const scenarios = [s1, s2, s3];
  const interetsList = scenarios.map((s) => s.totalInteretsXOF);
  const economieInteretsMaxXOF =
    interetsList.length > 0 ? Math.max(...interetsList) - Math.min(...interetsList) : 0;

  // Sélection stratégique : si amortissement constant respecte le seuil prudentiel BCEAO (DSCR min >= 1.25), il minimise le coût ;
  // sinon si annuités constantes respecte >= 1.25, on le privilégie ; sinon différé partiel pour protéger la trésorerie de démarrage.
  let scenarioRecommande: TypeScenarioRemboursement = "ANNUITES_CONSTANTES";
  let commentaireStrategique = "";

  if (s2.dscrMin >= 1.25) {
    scenarioRecommande = "AMORTISSEMENT_CONSTANT";
    commentaireStrategique = `L'amortissement constant maintient un DSCR minimum de ${s2.dscrMin}x (≥ 1,25x BCEAO) tout en réduisant la charge d'intérêts de ${(s1.totalInteretsXOF - s2.totalInteretsXOF).toLocaleString("fr-FR")} XOF par rapport aux annuités constantes.`;
  } else if (s1.dscrMin >= 1.25) {
    scenarioRecommande = "ANNUITES_CONSTANTES";
    commentaireStrategique = `Les annuités constantes sécurisent le seuil prudentiel DSCR (${s1.dscrMin}x ≥ 1,25x) dès le premier mois sans alourdir la trésorerie de départ.`;
  } else {
    scenarioRecommande = "DIFFERE_PARTIEL";
    commentaireStrategique = `Le différé partiel soulage la trésorerie durant la phase de montée en charge (mensualité initiale de ${s3.mensualiteMinXOF.toLocaleString("fr-FR")} XOF), au prix d'un surcoût d'intérêts de ${(s3.totalInteretsXOF - s2.totalInteretsXOF).toLocaleString("fr-FR")} XOF.`;
  }

  return {
    scenarios,
    scenarioRecommande,
    economieInteretsMaxXOF,
    commentaireStrategique,
  };
}
