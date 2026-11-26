import { describe, it, expect } from "vitest";
import {
  calculerSyntheseCockpit,
  type DonneesCockpitClientInput,
} from "../src/lib/ohada/cockpit-client-360";

describe("Moteur du Cockpit Client 360 Simplifié (UX Pennylane / Ramp)", () => {
  const donneesClient: DonneesCockpitClientInput = {
    raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE",
    formeJuridique: "SA",
    pays: "Côte d'Ivoire",
    drapeau: "🇨🇮",
    devise: "XOF",
    regimeFiscal: "Régime Réel Normal",
    soldeBanqueXOF: 35_000_000,
    soldeCaisseXOF: 5_000_000,
    soldeMobileMoneyXOF: 8_000_000,
    chiffreAffairesMoisXOF: 45_000_000,
    chiffreAffairesMoisPrecedentXOF: 40_000_000,
    creancesClientsTotalXOF: 50_000_000,
    creancesClientsEnRetardXOF: 12_000_000,
    dettesFournisseursTotalXOF: 30_000_000,
    dettesFournisseursEchuesXOF: 5_000_000,
    nombreEcrituresEnAttente471: 4,
    rapprochementBancaireAJour: false,
    dateClotureExercice: "2024-12-31",
    dateDuJour: "2025-05-10",
  };

  it("calcule avec exactitude la trésorerie globale consolidée", () => {
    const synthese = calculerSyntheseCockpit(donneesClient);
    // 35M + 5M + 8M = 48M
    expect(synthese.tresorerieGlobaleDisponibleXOF).toBe(48_000_000);
  });

  it("calcule la croissance du chiffre d'affaires et le taux d'impayés", () => {
    const synthese = calculerSyntheseCockpit(donneesClient);
    // (45M - 40M) / 40M = +12.5%
    expect(synthese.evolutionCAMensuelPct).toBe(12.5);
    // 12M / 50M = 24%
    expect(synthese.tauxCreancesEnRetardPct).toBe(24);
  });

  it("génère les échéances fiscales et détecte les urgences du 15 du mois", () => {
    const synthese = calculerSyntheseCockpit(donneesClient);
    expect(synthese.echeancesImminentes.length).toBe(3);

    const echTVA = synthese.echeancesImminentes.find((e) => e.type === "TVA");
    expect(echTVA).toBeDefined();
    // Du 10 mai au 15 mai = 5 jours
    expect(echTVA?.joursRestants).toBe(5);
    expect(echTVA?.statut).toBe("IMMINENT_MOINS_7J");
  });

  it("génère des actions prioritaires concrètes pour l'expert et le client", () => {
    const synthese = calculerSyntheseCockpit(donneesClient);
    expect(synthese.actionsPrioritairesAFaire.length).toBeGreaterThanOrEqual(3);

    // Détection du rapprochement non fait
    expect(
      synthese.actionsPrioritairesAFaire.some((a) => a.id === "ACT-RAPPROCHEMENT")
    ).toBe(true);

    // Détection des 4 suspends en 471
    expect(
      synthese.actionsPrioritairesAFaire.some((a) => a.id === "ACT-SUSPENS-471")
    ).toBe(true);

    // Détection des relances clients
    expect(
      synthese.actionsPrioritairesAFaire.some((a) => a.id === "ACT-RECOUVREMENT")
    ).toBe(true);
  });
});
