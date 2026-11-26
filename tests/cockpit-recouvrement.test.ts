import { describe, expect, it } from "vitest";
import {
  analyserPortefeuilleFactures,
  calculerJoursRetard,
  déterminerStatutRelance,
  générerScénarioRelance,
  type FactureImpayée,
} from "@/lib/ohada/cockpit-recouvrement";

const factureBase: FactureImpayée = {
  numéroFacture: "FAC-2026-041",
  clientNom: "SAHEL DISTRIBUTION SA",
  clientTéléphone: "+221771234567",
  clientEmail: "compta@saheldist.sn",
  montantTTCXOF: 5_000_000,
  montantPayéXOF: 2_000_000,
  dateÉchéance: "2026-07-01",
  dateAujourdhui: "2026-10-15",
};

describe("Cockpit Recouvrement & Lettrage Mobile Money", () => {
  it("calcule correctement le nombre de jours de retard", () => {
    expect(calculerJoursRetard("2026-10-01", "2026-11-01")).toBe(31);
    expect(calculerJoursRetard("2026-12-01", "2026-11-01")).toBe(0);
  });

  it("retourne SECOND_RAPPEL pour 45 jours de retard", () => {
    expect(déterminerStatutRelance(45)).toBe("SECOND_RAPPEL");
  });

  it("retourne CONTENTIEUX pour 95 jours de retard", () => {
    expect(déterminerStatutRelance(95)).toBe("CONTENTIEUX");
  });

  it("calcule montantRestant = TTC - Payé et inclut WHATSAPP dans les canaux", () => {
    const scenario = générerScénarioRelance(factureBase);
    expect(scenario.montantRestantXOF).toBe(3_000_000);
    expect(scenario.canauxRecommandés).toContain("WHATSAPP");
    expect(scenario.messageMobile.length).toBeLessThanOrEqual(160);
  });

  it("génère une écriture de reclassement en 416 Clients douteux si CONTENTIEUX", () => {
    const scenario = générerScénarioRelance(factureBase);
    expect(scenario.statutRelance).toBe("CONTENTIEUX");
    expect(scenario.odLettrageComptable.some((od) => od.compte.startsWith("416"))).toBe(true);
  });

  it("calcule le taux de recouvrement sur un portefeuille de factures", () => {
    const res = analyserPortefeuilleFactures([
      factureBase,
      {
        ...factureBase,
        numéroFacture: "FAC-2026-042",
        montantTTCXOF: 5_000_000,
        montantPayéXOF: 5_000_000,
        dateÉchéance: "2026-10-10",
      },
    ]);
    // 7M payés / 10M TTC = 70.0%
    expect(res.tauxRecouvrement).toBe(70);
    expect(res.totalImpayéXOF).toBe(3_000_000);
  });
});
