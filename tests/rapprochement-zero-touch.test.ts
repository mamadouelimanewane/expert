import { describe, it, expect } from "vitest";
import {
  reconcilierTransactionsZeroTouch,
  calculerSyntheseRapprochement,
  type TransactionBancaireLigne,
  type EcritureComptableAttente,
} from "@/lib/ohada/rapprochement-zero-touch";

describe("Pack 24: Rapprochement Bancaire & Mobile Money Zero-Touch", () => {
  it("rapproche un règlement exact avec libellé concordant", () => {
    const tx: TransactionBancaireLigne = {
      id: "tx-1",
      dateTransaction: "2025-05-10",
      libelle: "VIR RECU SODECI CI REGLEMENT FAC-889",
      montantDebitXOF: 0,
      montantCreditXOF: 450_000,
      compteTresorerie: "521100",
    };

    const ecriture: EcritureComptableAttente = {
      id: "ec-1",
      numeroPiece: "FAC-889",
      tiersNom: "SODECI",
      compteTiers: "411100",
      montantAttenduXOF: 450_000,
      sens: "CREDIT",
      estPrestationServiceSoumiseBRS: false,
      tauxBRS: 0,
    };

    const propositions = reconcilierTransactionsZeroTouch([tx], [ecriture]);
    expect(propositions.length).toBe(1);
    expect(propositions[0].typeEcart).toBe("EXACT");
    expect(propositions[0].statutAutoValidation).toBe(true);
    expect(propositions[0].scoreConfiance).toBeGreaterThanOrEqual(90);

    // Vérification de l'équilibre Débit = Crédit dans l'écriture suggérée
    const totalDebit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.debit, 0);
    const totalCredit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.credit, 0);
    expect(totalDebit).toBe(totalCredit);
  });

  it("gère la commission Mobile Money (1% Wave) avec écriture en compte 6318", () => {
    // Facture client émise de 200 000 XOF
    // Règlement Wave reçu sur le compte: 198 000 XOF (frais 1% = 2 000 XOF)
    const txWave: TransactionBancaireLigne = {
      id: "tx-2",
      dateTransaction: "2025-05-12",
      libelle: "WAVE PAIEMENT RECU PHARMACIE DU PORT REF FAC-404",
      montantDebitXOF: 0,
      montantCreditXOF: 198_000,
      compteTresorerie: "582100",
    };

    const ecriture: EcritureComptableAttente = {
      id: "ec-2",
      numeroPiece: "FAC-404",
      tiersNom: "PHARMACIE DU PORT",
      compteTiers: "411100",
      montantAttenduXOF: 200_000,
      sens: "CREDIT",
      estPrestationServiceSoumiseBRS: false,
      tauxBRS: 0,
    };

    const propositions = reconcilierTransactionsZeroTouch([txWave], [ecriture]);
    expect(propositions.length).toBe(1);
    expect(propositions[0].typeEcart).toBe("COMMISSION_MOBILE_MONEY");
    expect(propositions[0].fraisCommissionsImputesXOF).toBe(2000);
    expect(propositions[0].compteFraisSuggere).toBe("631800");

    // Équilibre de l'écriture
    const totalDebit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.debit, 0);
    const totalCredit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.credit, 0);
    expect(totalDebit).toBe(totalCredit);
    expect(totalDebit).toBe(200_000);
  });

  it("gère l'imputation de la retenue à la source BRS (5%) en compte 4472", () => {
    // Prestation de 1 000 000 XOF réglée 950 000 XOF après déduction BRS 5%
    const txBrs: TransactionBancaireLigne = {
      id: "tx-3",
      dateTransaction: "2025-05-14",
      libelle: "VIR EMIS DIRECTION DES DOUANES REGLEMENT PRESTATION FAC-550",
      montantDebitXOF: 0,
      montantCreditXOF: 950_000,
      compteTresorerie: "521100",
    };

    const ecriture: EcritureComptableAttente = {
      id: "ec-3",
      numeroPiece: "FAC-550",
      tiersNom: "DIRECTION DES DOUANES",
      compteTiers: "411100",
      montantAttenduXOF: 1_000_000,
      sens: "CREDIT",
      estPrestationServiceSoumiseBRS: true,
      tauxBRS: 0.05,
    };

    const propositions = reconcilierTransactionsZeroTouch([txBrs], [ecriture]);
    expect(propositions.length).toBe(1);
    expect(propositions[0].typeEcart).toBe("RETENUE_BRS");
    expect(propositions[0].retenueBrsImputeeXOF).toBe(50_000);
    expect(propositions[0].compteBrsSuggere).toBe("447200");

    // Équilibre
    const totalDebit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.debit, 0);
    const totalCredit = propositions[0].ecritureEquilibrageSuggeree.reduce((s, l) => s + l.credit, 0);
    expect(totalDebit).toBe(totalCredit);
    expect(totalDebit).toBe(1_000_000);
  });

  it("calcule la synthèse globale du rapprochement", () => {
    const transactions: TransactionBancaireLigne[] = [
      { id: "1", dateTransaction: "2025-05-10", libelle: "VIR A", montantDebitXOF: 0, montantCreditXOF: 100000, compteTresorerie: "521100" },
      { id: "2", dateTransaction: "2025-05-11", libelle: "VIR B", montantDebitXOF: 0, montantCreditXOF: 200000, compteTresorerie: "521100" },
    ];

    const propositions = reconcilierTransactionsZeroTouch(transactions, []);
    const synthese = calculerSyntheseRapprochement(transactions, propositions);

    expect(synthese.totalTransactions).toBe(2);
    expect(synthese.totalMontantFluxXOF).toBe(300_000);
    expect(synthese.transactionsOrphelines).toBe(2);
    expect(synthese.tauxRapprochementAutoPourcent).toBe(0);
  });
});
