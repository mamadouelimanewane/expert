export type ModeFinancement = "CREDIT_BANCAIRE" | "LEASING" | "AFFACTURAGE";

export interface InputComparateurFinancement {
  montantBesoinXOF: number;
  dureeMois: number;
  tauxISPourcent: number; // ex. 30 (Sénégal/UEMOA) ou 25 (CI)
  // Paramètres Crédit bancaire
  tauxCreditAnnuelPourcent: number;
  fraisDossierCreditPourcent: number;
  apportPersonnelPourcent: number;
  // Paramètres Leasing (Crédit-bail)
  tauxLeasingAnnuelPourcent: number;
  valeurResiduellePourcent: number;
  depotGarantieLeasingPourcent: number;
  // Paramètres Affacturage
  dsoMoyenJours: number;
  commissionAffacturagePourcent: number;
  tauxFinancementFactorAnnuelPourcent: number;
  retenueGarantieFactorPourcent: number;
}

export interface OptionFinancementEvaluee {
  mode: ModeFinancement;
  libelle: string;
  montantFinanceXOF: number;
  apportOuRetenueInitialeXOF: number;
  mensualiteOuLoyerMoyenXOF: number;
  coutFinancierBrutXOF: number;
  economieFiscaleISXOF: number;
  coutNetApresISXOF: number;
  tauxEffectifNetPourcent: number;
  delaiDeblocageJours: number;
  avantages: string[];
  limites: string[];
}

export interface ResultatComparateurFinancement {
  options: OptionFinancementEvaluee[];
  modeRecommande: ModeFinancement;
  justificationRecommandation: string;
  economieVsPlusCherXOF: number;
}

function calculerMensualite(capital: number, tauxAnnuelPct: number, dureeMois: number): number {
  if (capital <= 0 || dureeMois <= 0) return 0;
  const r = tauxAnnuelPct / 100 / 12;
  if (r === 0) return capital / dureeMois;
  return (capital * r) / (1 - Math.pow(1 + r, -dureeMois));
}

export function comparerModesFinancement(
  input: InputComparateurFinancement
): ResultatComparateurFinancement {
  const besoin = Math.max(0, input.montantBesoinXOF);
  const dureeMois = Math.max(1, Math.round(input.dureeMois));
  const tauxIS = Math.max(0, Math.min(50, input.tauxISPourcent)) / 100;

  // 1. Crédit bancaire classique
  const apportCredit = Math.round(besoin * (input.apportPersonnelPourcent / 100));
  const capitalEmprunte = Math.max(0, besoin - apportCredit);
  const mensualiteCredit = calculerMensualite(
    capitalEmprunte,
    input.tauxCreditAnnuelPourcent,
    dureeMois
  );
  const totalRembourseCredit = mensualiteCredit * dureeMois;
  const interetsCredit = Math.max(0, totalRembourseCredit - capitalEmprunte);
  const fraisDossierCredit = Math.round(capitalEmprunte * (input.fraisDossierCreditPourcent / 100));
  const coutBrutCredit = Math.round(interetsCredit + fraisDossierCredit);
  const economieISCredit = Math.round(coutBrutCredit * tauxIS);
  const coutNetCredit = Math.max(0, coutBrutCredit - economieISCredit);
  const tauxNetCredit =
    capitalEmprunte > 0
      ? Number(((coutNetCredit / capitalEmprunte) * (12 / dureeMois) * 100).toFixed(2))
      : 0;

  const optionCredit: OptionFinancementEvaluee = {
    mode: "CREDIT_BANCAIRE",
    libelle: "Crédit Bancaire Classique (MT/LT)",
    montantFinanceXOF: capitalEmprunte,
    apportOuRetenueInitialeXOF: apportCredit,
    mensualiteOuLoyerMoyenXOF: Math.round(mensualiteCredit),
    coutFinancierBrutXOF: coutBrutCredit,
    economieFiscaleISXOF: economieISCredit,
    coutNetApresISXOF: coutNetCredit,
    tauxEffectifNetPourcent: tauxNetCredit,
    delaiDeblocageJours: 30,
    avantages: [
      "Propriété immédiate de l'actif financé",
      "Coût nominal souvent inférieur au leasing sur les dossiers notés BCEAO A/B",
    ],
    limites: [
      "Exige un apport personnel et des garanties réelles (hypothèque / nantissement)",
      "Délai d'instruction comité des engagements (20 à 45 jours)",
    ],
  };

  // 2. Crédit-bail (Leasing)
  const depotGarantie = Math.round(besoin * (input.depotGarantieLeasingPourcent / 100));
  const valeurResiduelle = Math.round(besoin * (input.valeurResiduellePourcent / 100));
  const baseAmortissableLeasing = Math.max(0, besoin - valeurResiduelle);
  const loyerMensuelLeasing =
    calculerMensualite(baseAmortissableLeasing, input.tauxLeasingAnnuelPourcent, dureeMois) +
    valeurResiduelle * (input.tauxLeasingAnnuelPourcent / 100 / 12);
  const totalLoyersLeasing = loyerMensuelLeasing * dureeMois;
  const coutBrutLeasing = Math.max(
    0,
    Math.round(totalLoyersLeasing + valeurResiduelle - besoin)
  );
  // En fiscalité OHADA, la charge financière + dotation (ou loyer) génère un bouclier fiscal sur le surcoût
  const economieISLeasing = Math.round(coutBrutLeasing * tauxIS);
  const coutNetLeasing = Math.max(0, coutBrutLeasing - economieISLeasing);
  const tauxNetLeasing =
    besoin > 0
      ? Number(((coutNetLeasing / besoin) * (12 / dureeMois) * 100).toFixed(2))
      : 0;

  const optionLeasing: OptionFinancementEvaluee = {
    mode: "LEASING",
    libelle: "Crédit-Bail Mobilier / Immobilier (Leasing)",
    montantFinanceXOF: besoin,
    apportOuRetenueInitialeXOF: depotGarantie,
    mensualiteOuLoyerMoyenXOF: Math.round(loyerMensuelLeasing),
    coutFinancierBrutXOF: coutBrutLeasing,
    economieFiscaleISXOF: economieISLeasing,
    coutNetApresISXOF: coutNetLeasing,
    tauxEffectifNetPourcent: tauxNetLeasing,
    delaiDeblocageJours: 10,
    avantages: [
      "Financement jusqu'à 100% TTC de l'équipement sans alourdir la trésorerie initiale",
      "Garantie portée par le bien lui-même (propriété du bailleur jusqu'à levée d'option)",
    ],
    limites: [
      "Taux implicite généralement supérieur de 1 à 2,5 pts au crédit bancaire",
      "Enregistrement en contrat de location-financement (SYSCOHADA révisé)",
    ],
  };

  // 3. Affacturage (Factoring sur la durée équivalente en cycles de DSO)
  const retenueGarantie = Math.round(besoin * (input.retenueGarantieFactorPourcent / 100));
  const netDecaisseFactor = Math.max(0, besoin - retenueGarantie);
  const nbRotations = Math.max(1, (dureeMois * 30) / Math.max(15, input.dsoMoyenJours));
  const commissionGestion = Math.round(
    besoin * (input.commissionAffacturagePourcent / 100) * nbRotations
  );
  const coutFinancementFactor = Math.round(
    netDecaisseFactor * (input.tauxFinancementFactorAnnuelPourcent / 100) * (dureeMois / 12)
  );
  const coutBrutFactor = commissionGestion + coutFinancementFactor;
  const economieISFactor = Math.round(coutBrutFactor * tauxIS);
  const coutNetFactor = Math.max(0, coutBrutFactor - economieISFactor);
  const tauxNetFactor =
    netDecaisseFactor > 0
      ? Number(((coutNetFactor / netDecaisseFactor) * (12 / dureeMois) * 100).toFixed(2))
      : 0;

  const optionFactor: OptionFinancementEvaluee = {
    mode: "AFFACTURAGE",
    libelle: "Affacturage (Factoring Créances Clients)",
    montantFinanceXOF: netDecaisseFactor,
    apportOuRetenueInitialeXOF: retenueGarantie,
    mensualiteOuLoyerMoyenXOF: Math.round(coutBrutFactor / dureeMois),
    coutFinancierBrutXOF: coutBrutFactor,
    economieFiscaleISXOF: economieISFactor,
    coutNetApresISXOF: coutNetFactor,
    tauxEffectifNetPourcent: tauxNetFactor,
    delaiDeblocageJours: 2,
    avantages: [
      "Déblocage de trésorerie en 48h sur factures validées",
      "Externalisation du recouvrement et garantie contre l'insolvabilité (sans recours)",
    ],
    limites: [
      "Coûteux si utilisé comme financement long (> 12 mois) en raison des commissions de rotation",
      "Nécessite un portefeuille de créances B2B / État éligibles",
    ],
  };

  const options = [optionCredit, optionLeasing, optionFactor];
  const triesParCoutNet = [...options].sort((a, b) => a.coutNetApresISXOF - b.coutNetApresISXOF);
  const meilleur = triesParCoutNet[0];
  const plusCher = triesParCoutNet[triesParCoutNet.length - 1];
  const economieVsPlusCherXOF = plusCher.coutNetApresISXOF - meilleur.coutNetApresISXOF;

  const justificationRecommandation =
    meilleur.mode === "CREDIT_BANCAIRE"
      ? `Le crédit bancaire offre le coût net après IS le plus faible (${meilleur.coutNetApresISXOF.toLocaleString("fr-FR")} XOF), permettant d'économiser ${economieVsPlusCherXOF.toLocaleString("fr-FR")} XOF par rapport à l'option la plus onéreuse.`
      : meilleur.mode === "LEASING"
        ? `Le crédit-bail optimise le besoin net après impôt (${meilleur.coutNetApresISXOF.toLocaleString("fr-FR")} XOF) tout en préservant la capacité d'endettement initiale.`
        : `L'affacturage est le plus compétitif sur cet horizon court (${meilleur.coutNetApresISXOF.toLocaleString("fr-FR")} XOF) avec un déblocage sous 48h.`;

  return {
    options,
    modeRecommande: meilleur.mode,
    justificationRecommandation,
    economieVsPlusCherXOF,
  };
}
