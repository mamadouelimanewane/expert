import { describe, expect, it } from "vitest";
import { kpisReels } from "@/lib/cabinet/kpi-reels";

const d = (s: string) => new Date(s);
describe("Indicateurs de direction sur données réelles", () => {
  it("calcule facturation, encaissements, travaux en cours, marge et délais", () => {
    const k = kpisReels({
      debut: d("2027-01-01"), fin: d("2027-02-01"), libelle: "Janvier 2027", maintenant: d("2027-01-31"),
      factures: [
        { total: 1_000_000, status: "PAID", issueDate: d("2027-01-05"), paidDate: d("2027-01-25") },
        { total: 500_000, status: "SENT", issueDate: d("2027-01-10"), paidDate: null },
        { total: 300_000, status: "DRAFT", issueDate: d("2027-01-11"), paidDate: null },
      ],
      temps: [
        { duration: 10, status: "APPROVED", date: d("2027-01-12"), userNom: "Awa", costRate: 10_000, tauxFacturation: 25_000 },
        { duration: 5, status: "INVOICED", date: d("2027-01-06"), userNom: "Awa", costRate: 10_000, tauxFacturation: 25_000 },
        { duration: 4, status: "DRAFT", date: d("2027-01-20"), userNom: "Moussa", costRate: null, tauxFacturation: null },
      ],
      missions: [
        { status: "IN_PROGRESS", deadline: d("2027-01-15"), startDate: d("2026-12-01"), updatedAt: d("2027-01-10") },
        { status: "COMPLETED", deadline: null, startDate: d("2027-01-01"), updatedAt: d("2027-01-21") },
      ],
    });
    expect(k).toMatchObject({ factureEmises_XOF: 1_500_000, factureEncaissees_XOF: 1_000_000, enCoursRecouvrement_XOF: 500_000, tauxRecouvrement_pct: 66.7, wip_XOF: 250_000, nbMissionsActives: 1, nbMissionsEnRetard: 1, delaiMoyenRecouvrement_jours: 20, delaiMoyenProduction_jours: 20 });
    expect(k.margeGlobaleMissions_pct).toBe(90);
    expect(k.couverture).toEqual({ heuresSansTaux: 4, heuresSansCout: 4, heures: 19 });
    expect(k.alertes.map((a) => a.niveau)).toEqual(["INFO", "INFO", "WARNING"]);
  });
});
