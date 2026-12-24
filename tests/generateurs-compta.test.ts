import { describe, expect, it } from "vitest";
import { comptesImmobilisation, ecritureDotations, ecritureHonoraires, ecriturePaie, ecritureVariationStocks } from "@/lib/compta/generateurs";
import { controlerEcriture } from "@/lib/compta/journal";

const ok = (lignes: Parameters<typeof controlerEcriture>[0]["lignes"]) => controlerEcriture({ date: "2027-12-31", libelle: "x", journal: "OD", lignes }, [], ["OD"]);

describe("écritures issues des modules", () => {
  it("dotations aux amortissements", () => {
    const r = ecritureDotations([{ id: "1", code: "I1", label: "Toyota", category: "Véhicule de transport", value: 10_000_000, purchaseDate: new Date("2026-01-01"), serviceDate: new Date("2026-01-01"), usefulLifeYears: 5, residualValue: 0, depreciationMethod: "LINEAIRE", status: "FOUND" }, { id: "2", code: "I2", label: "PC", category: "Informatique", value: 900_000, purchaseDate: new Date("2026-01-01"), serviceDate: null, usefulLifeYears: null, residualValue: 0, depreciationMethod: "LINEAIRE", status: "FOUND" }], 2027);
    expect(r.total).toBe(2_000_000);
    expect(r.lignes.map((l) => l.compte)).toEqual(["681300", "284500"]);
    expect(r.anomalies).toHaveLength(1);
    expect(ok(r.lignes)).toEqual([]);
    expect(comptesImmobilisation("Logiciel comptable").amort).toBe("281300");
  });
  it("salaires", () => {
    const r = ecriturePaie([{ grossSalary: 500_000, netSalary: 430_000, taxes: 40_000, employeeSocials: 30_000, employerSocials: 90_000 }], "Janvier 2027");
    expect(ok(r.lignes)).toEqual([]);
    expect(r.avertissement).toBeNull();
    expect(r.lignes.find((l) => l.compte === "431100")?.credit).toBe(120_000);
  });
  it("variation des stocks et honoraires", () => {
    expect(ok(ecritureVariationStocks({ "311000": 2_000_000 }, { "311000": 2_500_000, "321000": 300_000 }, "31/12/2027"))).toEqual([]);
    expect(ok(ecritureHonoraires({ invoiceNumber: "F1", subtotal: 1_000_000, taxAmount: 180_000, total: 1_180_000 }, { id: "t", compteCollectif: "411100" }, new Date()))).toEqual([]);
  });
});
