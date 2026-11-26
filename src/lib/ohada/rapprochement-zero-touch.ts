/**
 * Moteur de Rapprochement Bancaire & Mobile Money "Zero-Touch"
 * Gestion native des commissions d'opérateurs, de la retenue BRS et du lettrage automatique SYSCOHADA.
 */

export interface TransactionBancaireLigne {
  id: string;
  dateTransaction: string;
  libelle: string;
  montantDebitXOF: number;
  montantCreditXOF: number;
  compteTresorerie: "521100" | "582100" | "571100"; // Banque, Mobile Money, Caisse
  statutRapprochement?: "RAPPROCHE" | "A_VALIDER" | "NON_RAPPROCHE";
}

export interface EcritureComptableAttente {
  id: string;
  numeroPiece: string;
  tiersNom: string;
  compteTiers: string; // 411100 ou 401100
  montantAttenduXOF: number;
  sens: "DEBIT" | "CREDIT";
  estPrestationServiceSoumiseBRS: boolean;
  tauxBRS: number; // ex: 0.05 (5%)
}

export interface PropositionRapprochement {
  transactionId: string;
  ecritureId: string;
  libelleTransaction: string;
  montantTransactionXOF: number;
  montantInitialAttenduXOF: number;
  ecartConstatéXOF: number;
  typeEcart: "EXACT" | "COMMISSION_MOBILE_MONEY" | "RETENUE_BRS" | "COMMISSION_ET_BRS" | "ECART_REGLEMENT";
  fraisCommissionsImputesXOF: number;
  retenueBrsImputeeXOF: number;
  compteFraisSuggere?: string;
  compteBrsSuggere?: string;
  scoreConfiance: number; // 0 - 100
  statutAutoValidation: boolean; // true si score >= 90
  ecritureEquilibrageSuggeree: {
    compte: string;
    intitule: string;
    debit: number;
    credit: number;
  }[];
}

export interface SyntheseRapprochementZeroTouch {
  totalTransactions: number;
  totalMontantFluxXOF: number;
  transactionsAutoValidees: number;
  transactionsAValider: number;
  transactionsOrphelines: number;
  tauxRapprochementAutoPourcent: number;
  totalCommissionsDetecteesXOF: number;
  totalBrsDetecteeXOF: number;
}

/**
 * Moteur de réconciliation heuristique et fiscale SYSCOHADA
 */
export function reconcilierTransactionsZeroTouch(
  transactions: TransactionBancaireLigne[],
  ecrituresAttente: EcritureComptableAttente[]
): PropositionRapprochement[] {
  const propositions: PropositionRapprochement[] = [];

  for (const tx of transactions) {
    const montantTx = tx.montantCreditXOF > 0 ? tx.montantCreditXOF : tx.montantDebitXOF;
    const texteTx = tx.libelle.toLowerCase();

    // Recherche de la meilleure écriture candidate
    let meilleureCandidature: EcritureComptableAttente | null = null;
    let meilleurScore = 0;
    let typeEcartDetecte: PropositionRapprochement["typeEcart"] = "EXACT";
    let fraisImputes = 0;
    let brsImputee = 0;

    for (const ec of ecrituresAttente) {
      let score = 0;
      const nomTiersClean = ec.tiersNom.toLowerCase().replace(/[^a-z0-9]/g, " ");
      const motsTiers = nomTiersClean.split(/\s+/).filter((m) => m.length > 2);

      // Correspondance texte
      const matchMots = motsTiers.filter((m) => texteTx.includes(m)).length;
      if (matchMots > 0) {
        score += Math.min(50, matchMots * 20);
      }
      if (texteTx.includes(ec.numeroPiece.toLowerCase())) {
        score += 40;
      }

      // Cas 1: Écart Exact
      if (Math.abs(montantTx - ec.montantAttenduXOF) === 0) {
        score += 50;
        if (score > meilleurScore) {
          meilleurScore = score;
          meilleureCandidature = ec;
          typeEcartDetecte = "EXACT";
          fraisImputes = 0;
          brsImputee = 0;
        }
        continue;
      }

      // Cas 2: Commission Mobile Money (Wave 1% plafonné, OM 1%)
      const ecartTx = ec.montantAttenduXOF - montantTx;
      const estFraisMobile =
        (ecartTx > 0 && Math.abs(ecartTx - Math.round(ec.montantAttenduXOF * 0.01)) <= 50) ||
        (ecartTx === 5000 && ec.montantAttenduXOF >= 500_000); // Plafond Wave 5 000 F

      if (estFraisMobile) {
        score += 45;
        if (score > meilleurScore) {
          meilleurScore = score;
          meilleureCandidature = ec;
          typeEcartDetecte = "COMMISSION_MOBILE_MONEY";
          fraisImputes = ecartTx;
          brsImputee = 0;
        }
        continue;
      }

      // Cas 3: Retenue à la source BRS (5% ou taux configuré)
      if (ec.estPrestationServiceSoumiseBRS) {
        const montantBRSTheorique = Math.round(ec.montantAttenduXOF * (ec.tauxBRS || 0.05));
        if (Math.abs(ecartTx - montantBRSTheorique) <= 10) {
          score += 45;
          if (score > meilleurScore) {
            meilleurScore = score;
            meilleureCandidature = ec;
            typeEcartDetecte = "RETENUE_BRS";
            fraisImputes = 0;
            brsImputee = ecartTx;
          }
          continue;
        }
      }

      // Cas 4: Petit écart de règlement (< 500 XOF)
      if (Math.abs(ecartTx) <= 500) {
        score += 35;
        if (score > meilleurScore) {
          meilleurScore = score;
          meilleureCandidature = ec;
          typeEcartDetecte = "ECART_REGLEMENT";
          fraisImputes = ecartTx > 0 ? ecartTx : 0;
          brsImputee = 0;
        }
      }
    }

    if (meilleureCandidature && meilleurScore >= 40) {
      const scoreFinal = Math.min(100, meilleurScore);
      const ecritureEquilibrage: PropositionRapprochement["ecritureEquilibrageSuggeree"] = [];

      // Construction écriture SYSCOHADA d'apurement
      // Débit compte Trésorerie (521 ou 582)
      ecritureEquilibrage.push({
        compte: tx.compteTresorerie,
        intitule: `Trésorerie (${tx.compteTresorerie === "582100" ? "Mobile Money" : "Banque"})`,
        debit: montantTx,
        credit: 0,
      });

      // Si commission opérateur (compte 6318 ou 6311)
      if (fraisImputes > 0) {
        ecritureEquilibrage.push({
          compte: tx.compteTresorerie === "582100" ? "631800" : "631100",
          intitule: "Frais & commissions sur règlements",
          debit: fraisImputes,
          credit: 0,
        });
      }

      // Si BRS (compte 4472 Retenues BRS récupérables)
      if (brsImputee > 0) {
        ecritureEquilibrage.push({
          compte: "447200",
          intitule: "Retenue à la source BRS déductible (5%)",
          debit: brsImputee,
          credit: 0,
        });
      }

      // Crédit Tiers Client (411) ou Débit Fournisseur (401)
      ecritureEquilibrage.push({
        compte: meilleureCandidature.compteTiers,
        intitule: `Règlement ${meilleureCandidature.tiersNom} (Réf ${meilleureCandidature.numeroPiece})`,
        debit: 0,
        credit: meilleureCandidature.montantAttenduXOF,
      });

      propositions.push({
        transactionId: tx.id,
        ecritureId: meilleureCandidature.id,
        libelleTransaction: tx.libelle,
        montantTransactionXOF: montantTx,
        montantInitialAttenduXOF: meilleureCandidature.montantAttenduXOF,
        ecartConstatéXOF: Math.abs(meilleureCandidature.montantAttenduXOF - montantTx),
        typeEcart: typeEcartDetecte,
        fraisCommissionsImputesXOF: fraisImputes,
        retenueBrsImputeeXOF: brsImputee,
        compteFraisSuggere: fraisImputes > 0 ? (tx.compteTresorerie === "582100" ? "631800" : "631100") : undefined,
        compteBrsSuggere: brsImputee > 0 ? "447200" : undefined,
        scoreConfiance: scoreFinal,
        statutAutoValidation: scoreFinal >= 85,
        ecritureEquilibrageSuggeree: ecritureEquilibrage,
      });
    }
  }

  return propositions;
}

/**
 * Calcule la synthèse de rapprochement d'un relevé bancaire ou relevé Mobile Money
 */
export function calculerSyntheseRapprochement(
  transactions: TransactionBancaireLigne[],
  propositions: PropositionRapprochement[]
): SyntheseRapprochementZeroTouch {
  const totalTransactions = transactions.length;
  const totalMontantFluxXOF = transactions.reduce(
    (s, t) => s + (t.montantCreditXOF > 0 ? t.montantCreditXOF : t.montantDebitXOF),
    0
  );

  const autoValidees = propositions.filter((p) => p.statutAutoValidation).length;
  const aValider = propositions.filter((p) => !p.statutAutoValidation).length;
  const orphelines = Math.max(0, totalTransactions - propositions.length);

  const totalCommissions = propositions.reduce((s, p) => s + p.fraisCommissionsImputesXOF, 0);
  const totalBrs = propositions.reduce((s, p) => s + p.retenueBrsImputeeXOF, 0);

  const tauxAuto = totalTransactions > 0 ? Math.round((autoValidees / totalTransactions) * 100) : 0;

  return {
    totalTransactions,
    totalMontantFluxXOF,
    transactionsAutoValidees: autoValidees,
    transactionsAValider: aValider,
    transactionsOrphelines: orphelines,
    tauxRapprochementAutoPourcent: tauxAuto,
    totalCommissionsDetecteesXOF: totalCommissions,
    totalBrsDetecteeXOF: totalBrs,
  };
}
