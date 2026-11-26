/**
 * Moteur d'Audit de Coupure des Comptes (Cut-Off) & Régularisations de Clôture
 * Références : SYSCOHADA Révisé (AUDCIF Art. 24 - Séparation des Exercices).
 * Détection et traitement des Factures Non Parvenues (FNP - 408), Charges Constatées d'Avance (CCA - 476),
 * Factures À Établir (FAE - 418) et Produits Constatés d'Avance (PCA - 477).
 * Calcul automatique du prorata temporis au jour près et génération des écritures d'extourne au 01/01/N+1.
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export type TypeRegularisationCutOff = "FNP" | "CCA" | "FAE" | "PCA";

export interface LignePieceCutOffInput {
  id: string;
  typeOperation: TypeRegularisationCutOff;
  tiersNom: string;
  designation: string;
  compteChargeOuProduit: string;
  montantTotalHTXOF: number;
  tauxTVAPct: number; // ex: 18%
  dateLivraisonOuPrestation: string; // YYYY-MM-DD
  dateFacture?: string; // YYYY-MM-DD
  periodeCouvertureDebut?: string; // YYYY-MM-DD (pour CCA/PCA)
  periodeCouvertureFin?: string; // YYYY-MM-DD (pour CCA/PCA)
}

export interface ContexteCutOffInput {
  exerciceCloture: number;
  dateClotureExercice: string; // ex: "2024-12-31"
  lignes: LignePieceCutOffInput[];
}

export interface EcritureSYSCOHADAJournal {
  journal: "OD_INVENTAIRE" | "OD_EXTOURNE";
  date: string;
  compte: string;
  libelle: string;
  debitXOF: number;
  creditXOF: number;
}

export interface ResultatLigneCutOff {
  piece: LignePieceCutOffInput;
  montantRattacheExerciceNXOF: number;
  montantAReporterExerciceNPlus1XOF: number;
  montantTVAXOF: number;
  justificationCutOff: string;
}

export interface BilanAuditCutOff {
  exerciceCloture: number;
  dateClotureExercice: string;
  totalFNP_HTXOF: number;
  totalCCA_HTXOF: number;
  totalFAE_HTXOF: number;
  totalPCA_HTXOF: number;
  impactNetResultatExerciceNXOF: number; // (FAE + CCA) - (FNP + PCA)
  lignesTraitees: ResultatLigneCutOff[];
  ecrituresInventaire31Decembre: EcritureSYSCOHADAJournal[];
  ecrituresExtourne1erJanvier: EcritureSYSCOHADAJournal[];
  pointsControleCAC: string[];
}

/**
 * Calcul au prorata temporis (nombre de jours) pour les charges/produits à cheval.
 */
export function calculerQuotePartNPlus1(
  montantTotal: number,
  dateDebutStr?: string,
  dateFinStr?: string,
  dateClotureStr = "2024-12-31"
): { montantN: number; montantNPlus1: number } {
  if (!dateDebutStr || !dateFinStr) {
    return { montantN: 0, montantNPlus1: montantTotal };
  }

  const dDebut = new Date(dateDebutStr);
  const dFin = new Date(dateFinStr);
  const dCloture = new Date(dateClotureStr);

  const totalJours = Math.max(1, Math.round((dFin.getTime() - dDebut.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  if (dFin <= dCloture) {
    // Entièrement en N
    return { montantN: montantTotal, montantNPlus1: 0 };
  }

  if (dDebut > dCloture) {
    // Entièrement en N+1
    return { montantN: 0, montantNPlus1: montantTotal };
  }

  // Période à cheval
  const joursEnNPlus1 = Math.round((dFin.getTime() - dCloture.getTime()) / (1000 * 60 * 60 * 24));
  const montantNPlus1 = Math.round((montantTotal * joursEnNPlus1) / totalJours);
  const montantN = montantTotal - montantNPlus1;

  return { montantN, montantNPlus1 };
}

export function auditerEtTraiterCutOff(
  contexte: ContexteCutOffInput
): BilanAuditCutOff {
  let totalFNP = 0;
  let totalCCA = 0;
  let totalFAE = 0;
  let totalPCA = 0;

  const lignesTraitees: ResultatLigneCutOff[] = [];
  const ecritures31Dec: EcritureSYSCOHADAJournal[] = [];
  const dateCloture = contexte.dateClotureExercice;
  const dateExtourne = `${contexte.exerciceCloture + 1}-01-01`;

  for (const piece of contexte.lignes) {
    let montantRegulHT = piece.montantTotalHTXOF;
    let justification = "";

    if (piece.typeOperation === "FNP") {
      // Facture Non Parvenue : la charge appartient à N car réceptionnée en N
      montantRegulHT = piece.montantTotalHTXOF;
      totalFNP += montantRegulHT;
      justification = `Prestation/Livraison reçue le ${piece.dateLivraisonOuPrestation} sans facture définitive reçue au 31/12. Imputation en compte 4081.`;

      const tva = Math.round((montantRegulHT * piece.tauxTVAPct) / 100);
      const ttc = montantRegulHT + tva;

      // Écriture 31/12/N
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: piece.compteChargeOuProduit,
        libelle: `FNP - ${piece.designation} (${piece.tiersNom})`,
        debitXOF: montantRegulHT,
        creditXOF: 0,
      });
      if (tva > 0) {
        ecritures31Dec.push({
          journal: "OD_INVENTAIRE",
          date: dateCloture,
          compte: "4455",
          libelle: `TVA sur factures non parvenues - ${piece.tiersNom}`,
          debitXOF: tva,
          creditXOF: 0,
        });
      }
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: "4081",
        libelle: `Fournisseurs, factures non parvenues - ${piece.tiersNom}`,
        debitXOF: 0,
        creditXOF: ttc,
      });

      lignesTraitees.push({
        piece,
        montantRattacheExerciceNXOF: montantRegulHT,
        montantAReporterExerciceNPlus1XOF: 0,
        montantTVAXOF: tva,
        justificationCutOff: justification,
      });
    } else if (piece.typeOperation === "CCA") {
      // Charge Constatée d'Avance : part de charge payée en N couvrant N+1
      const split = calculerQuotePartNPlus1(
        piece.montantTotalHTXOF,
        piece.periodeCouvertureDebut,
        piece.periodeCouvertureFin,
        dateCloture
      );
      montantRegulHT = split.montantNPlus1;
      totalCCA += montantRegulHT;
      justification = `Période à cheval du ${piece.periodeCouvertureDebut} au ${piece.periodeCouvertureFin}. Quote-part rattachée à N+1 sortie des charges de N via le compte 476.`;

      // Écriture 31/12/N (Pas de TVA sur les CCA en SYSCOHADA, la TVA ayant été déduite lors de la facture initiale)
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: "476",
        libelle: `Charges constatées d'avance - ${piece.designation} (${piece.tiersNom})`,
        debitXOF: montantRegulHT,
        creditXOF: 0,
      });
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: piece.compteChargeOuProduit,
        libelle: `Annulation part N+1 - ${piece.designation}`,
        debitXOF: 0,
        creditXOF: montantRegulHT,
      });

      lignesTraitees.push({
        piece,
        montantRattacheExerciceNXOF: split.montantN,
        montantAReporterExerciceNPlus1XOF: montantRegulHT,
        montantTVAXOF: 0,
        justificationCutOff: justification,
      });
    } else if (piece.typeOperation === "FAE") {
      // Facture À Établir : vente réalisée en N, client pas encore facturé
      montantRegulHT = piece.montantTotalHTXOF;
      totalFAE += montantRegulHT;
      justification = `Livraison ou prestation client achevée le ${piece.dateLivraisonOuPrestation} sans facture émise au 31/12. Imputation en compte 4181.`;

      const tva = Math.round((montantRegulHT * piece.tauxTVAPct) / 100);
      const ttc = montantRegulHT + tva;

      // Écriture 31/12/N
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: "4181",
        libelle: `Clients, factures à établir - ${piece.tiersNom}`,
        debitXOF: ttc,
        creditXOF: 0,
      });
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: piece.compteChargeOuProduit,
        libelle: `Ventes à rattacher à N - ${piece.designation}`,
        debitXOF: 0,
        creditXOF: montantRegulHT,
      });
      if (tva > 0) {
        ecritures31Dec.push({
          journal: "OD_INVENTAIRE",
          date: dateCloture,
          compte: "4435",
          libelle: `TVA sur factures à établir - ${piece.tiersNom}`,
          debitXOF: 0,
          creditXOF: tva,
        });
      }

      lignesTraitees.push({
        piece,
        montantRattacheExerciceNXOF: montantRegulHT,
        montantAReporterExerciceNPlus1XOF: 0,
        montantTVAXOF: tva,
        justificationCutOff: justification,
      });
    } else if (piece.typeOperation === "PCA") {
      // Produit Constaté d'Avance : facture client émise en N couvrant N+1
      const split = calculerQuotePartNPlus1(
        piece.montantTotalHTXOF,
        piece.periodeCouvertureDebut,
        piece.periodeCouvertureFin,
        dateCloture
      );
      montantRegulHT = split.montantNPlus1;
      totalPCA += montantRegulHT;
      justification = `Prestation client à réaliser sur N+1. Quote-part neutralisée du chiffre d'affaires de N via le compte 477.`;

      // Écriture 31/12/N
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: piece.compteChargeOuProduit,
        libelle: `Neutralisation CA N+1 - ${piece.designation}`,
        debitXOF: montantRegulHT,
        creditXOF: 0,
      });
      ecritures31Dec.push({
        journal: "OD_INVENTAIRE",
        date: dateCloture,
        compte: "477",
        libelle: `Produits constatés d'avance - ${piece.tiersNom}`,
        debitXOF: 0,
        creditXOF: montantRegulHT,
      });

      lignesTraitees.push({
        piece,
        montantRattacheExerciceNXOF: split.montantN,
        montantAReporterExerciceNPlus1XOF: montantRegulHT,
        montantTVAXOF: 0,
        justificationCutOff: justification,
      });
    }
  }

  // Écritures d'extourne automatique au 01/01/N+1 (inversion exacte des débits/crédits)
  const ecrituresExtourne: EcritureSYSCOHADAJournal[] = ecritures31Dec.map((e) => ({
    journal: "OD_EXTOURNE",
    date: dateExtourne,
    compte: e.compte,
    libelle: `Extourne ${e.libelle}`,
    debitXOF: e.creditXOF, // Inversion
    creditXOF: e.debitXOF, // Inversion
  }));

  // Impact net sur le résultat de l'exercice N :
  // FAE (+ produits) + CCA (+ diminution de charges) - FNP (- charges) - PCA (- diminution de produits)
  const impactNetResultat = (totalFAE + totalCCA) - (totalFNP + totalPCA);

  // Points de contrôle CAC
  const pointsControleCAC: string[] = [
    "S'assurer que toutes les livraisons intervenues avant le 31 décembre font l'objet d'une FNP (achats) ou d'une FAE (ventes).",
    "Vérifier le caractère effectif de l'extourne au 1er jour de l'exercice N+1 pour éviter tout risque de double comptabilisation des charges ou produits.",
    "Contrôler la déductibilité fiscale de la TVA sur les FNP (compte 4455 qui ne devient déductible qu'à réception de la facture originale normalisée).",
    "Examiner les bons de réception et bons d'expédition des 15 derniers jours de décembre et des 15 premiers jours de janvier.",
  ];

  return {
    exerciceCloture: contexte.exerciceCloture,
    dateClotureExercice: dateCloture,
    totalFNP_HTXOF: totalFNP,
    totalCCA_HTXOF: totalCCA,
    totalFAE_HTXOF: totalFAE,
    totalPCA_HTXOF: totalPCA,
    impactNetResultatExerciceNXOF: impactNetResultat,
    lignesTraitees,
    ecrituresInventaire31Decembre: ecritures31Dec,
    ecrituresExtourne1erJanvier: ecrituresExtourne,
    pointsControleCAC,
  };
}
