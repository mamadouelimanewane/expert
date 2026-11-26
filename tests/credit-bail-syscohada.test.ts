import { describe, it, expect } from "vitest";
import {
  retraiterCreditBailSYSCOHADA,
  resoudreTauxImplicitePeriodique,
  type ContratCreditBailInput,
} from "../src/lib/ohada/credit-bail-syscohada";

describe("Moteur de Retraitement Crédit-Bail SYSCOHADA (AUDCIF Art. 37-38)", () => {
  const contratTransport: ContratCreditBailInput = {
    idContrat: "CB-2025-001",
    bailleur: "ALBIOS LEASING CÔTE D'IVOIRE",
    designationBien: "Camion benne 20T Mercedes",
    categorieBien: "MATERIEL_TRANSPORT",
    valeurBienNeufXOF: 50_000_000,
    dureeContratMois: 36,
    periodiciteMois: 1, // Mensuel
    redevanceHTXOF: 1_650_000,
    tauxTVAPct: 18,
    depotGarantieXOF: 5_000_000,
    prixOptionAchatXOF: 1_000_000,
    dureeAmortissementEconomiqueAns: 5,
  };

  it("résout le taux implicite par dichotomie actuarielle", () => {
    const rPeriodique = resoudreTauxImplicitePeriodique(50_000_000, 1_650_000, 36, 1_000_000);
    expect(rPeriodique).toBeGreaterThan(0.005); // > 0.5% mensuel
    expect(rPeriodique).toBeLessThan(0.03); // < 3% mensuel
  });

  it("génère un échéancier financier complet sur 36 mois", () => {
    const bilan = retraiterCreditBailSYSCOHADA(contratTransport);

    expect(bilan.echeancier.length).toBe(36);
    expect(bilan.valeurEntreeActifXOF).toBe(50_000_000);
    expect(bilan.tauxActuarielAnnuelPct).toBeGreaterThan(5);

    // Première échéance
    const e1 = bilan.echeancier[0];
    expect(e1.numeroPeriode).toBe(1);
    expect(e1.loyerHTXOF).toBe(1_650_000);
    expect(e1.tvaXOF).toBe(Math.round(1_650_000 * 0.18));
    expect(e1.partInteretXOF + e1.partAmortissementCapitalXOF).toBe(1_650_000);

    // Dernière échéance : capital restant final doit être à 0
    const eFin = bilan.echeancier[35];
    expect(eFin.capitalRestantDuFinXOF).toBe(0);
  });

  it("génère des écritures d'entrée à l'actif équilibrées (Débit = Crédit)", () => {
    const bilan = retraiterCreditBailSYSCOHADA(contratTransport);

    const debitEntree = bilan.ecrituresEntreeActif.reduce((s, e) => s + e.debitXOF, 0);
    const creditEntree = bilan.ecrituresEntreeActif.reduce((s, e) => s + e.creditXOF, 0);

    expect(debitEntree).toBe(creditEntree);
    expect(debitEntree).toBe(50_000_000 + 5_000_000); // Actif + Dépôt de garantie

    // Compte de matériel de transport 245
    const ligneActif = bilan.ecrituresEntreeActif.find((e) => e.compte === "245");
    expect(ligneActif?.debitXOF).toBe(50_000_000);

    // Compte d'emprunt équivalent 172
    const ligneDette = bilan.ecrituresEntreeActif.find((e) => e.compte === "172");
    expect(ligneDette?.creditXOF).toBe(50_000_000);
  });

  it("génère des écritures de clôture et règlements de l'exercice N équilibrées", () => {
    const bilan = retraiterCreditBailSYSCOHADA(contratTransport);

    const debitAnnuel = bilan.ecrituresAnnuellePremiereAnnee.reduce((s, e) => s + e.debitXOF, 0);
    const creditAnnuel = bilan.ecrituresAnnuellePremiereAnnee.reduce((s, e) => s + e.creditXOF, 0);

    expect(debitAnnuel).toBe(creditAnnuel);

    // Dotation aux amortissements sur 5 ans = 50M / 5 = 10M
    expect(bilan.dotationAnnuelleAmortissementXOF).toBe(10_000_000);
    const ligneDotation = bilan.ecrituresAnnuellePremiereAnnee.find((e) => e.compte === "6813");
    expect(ligneDotation?.debitXOF).toBe(10_000_000);
  });

  it("adapte les comptes d'actif pour d'autres catégories (industriel 241, informatique 244)", () => {
    const contratInfo: ContratCreditBailInput = {
      ...contratTransport,
      idContrat: "CB-INFO-01",
      categorieBien: "MATERIEL_INFORMATIQUE",
      designationBien: "Serveurs et Baies SAN",
      valeurBienNeufXOF: 20_000_000,
      dureeContratMois: 24,
      redevanceHTXOF: 950_000,
      depotGarantieXOF: 0,
    };

    const bilan = retraiterCreditBailSYSCOHADA(contratInfo);
    const ligneActif = bilan.ecrituresEntreeActif.find((e) => e.compte === "244");
    expect(ligneActif).toBeDefined();
    expect(ligneActif?.debitXOF).toBe(20_000_000);
  });

  it("fournit une analyse fiscale rigoureuse pour la liasse (Tableau 7/8)", () => {
    const bilan = retraiterCreditBailSYSCOHADA(contratTransport);
    const af = bilan.analyseFiscalePremiereAnnee;

    expect(af.anneeExercice).toBe(1);
    expect(af.redevancesComptabiliseesOuPayeesXOF).toBe(1_650_000 * 12);
    expect(af.amortissementComptableSYSCOHADAXOF).toBe(10_000_000);
    expect(af.chargeComptableTotaleXOF).toBe(af.amortissementComptableSYSCOHADAXOF + af.interetsComptablesSYSCOHADAXOF);
  });
});
