import { describe, it, expect } from "vitest";
import {
  calculerBulletinPaie,
  calculerLivreDePaieBatch,
  type InputBulletinPaie,
} from "../src/lib/ohada/paie-multipayes";

// ─── Helper de base ───────────────────────────────────────────────────────────

function inputBase(
  pays: InputBulletinPaie["pays"],
  salaireBrutXOF: number
): InputBulletinPaie {
  return {
    pays,
    salaireBrutXOF,
    nombreEnfantsACharge: 0,
    statutMatrimonial: "CELIBATAIRE",
    anciennetéAnnées: 2,
    primesMontantXOF: 0,
    heuresSupplémentaires: 0,
    tauxHoraire: 0,
  };
}

describe("Paie Multi-Pays OHADA", () => {
  // ─── Test 1 : Sénégal — IPRES salarial ────────────────────────────────────

  it("1. Sénégal : brut 300 000 → IPRES salarial = round(300 000 × 5.6%)", () => {
    const bulletin = calculerBulletinPaie(inputBase("SENEGAL", 300_000));
    const ipres = bulletin.détailCotisationsSalariales.find((c) =>
      c.libellé.toLowerCase().includes("ipres")
    );

    expect(ipres).toBeDefined();
    // 300 000 < plafond 1 800 000 → base = 300 000
    expect(ipres!.montant).toBe(Math.round(300_000 * 5.6 / 100)); // 16 800
  });

  // ─── Test 2 : Côte d'Ivoire — CNPS salarial ───────────────────────────────

  it("2. Côte d'Ivoire : brut 200 000 → CNPS salarial = round(200 000 × 3.2%)", () => {
    const bulletin = calculerBulletinPaie(inputBase("COTE_IVOIRE", 200_000));
    const cnps = bulletin.détailCotisationsSalariales.find((c) =>
      c.libellé.toLowerCase().includes("cnps")
    );

    expect(cnps).toBeDefined();
    expect(cnps!.montant).toBe(Math.round(200_000 * 3.2 / 100)); // 6 400
  });

  // ─── Test 3 : Burkina Faso — CNSS salarial ────────────────────────────────

  it("3. Burkina Faso : CNSS salarial = round(brut × 5.5%)", () => {
    const brut = 250_000;
    const bulletin = calculerBulletinPaie(inputBase("BURKINA_FASO", brut));
    const cnss = bulletin.détailCotisationsSalariales.find((c) =>
      c.libellé.toLowerCase().includes("cnss")
    );

    expect(cnss).toBeDefined();
    expect(cnss!.montant).toBe(Math.round(brut * 5.5 / 100)); // 13 750
  });

  // ─── Test 4 : OD paie — débit 661 >= salaireNetXOF ────────────────────────

  it("4. OD paie : débit compte 661 >= salaireNetXOF", () => {
    const bulletin = calculerBulletinPaie(inputBase("MALI", 400_000));

    const od661 = bulletin.odPaie.find((od) => od.compte === "661");
    expect(od661).toBeDefined();
    expect(od661!.débitXOF).toBeGreaterThanOrEqual(bulletin.salaireNetXOF);
  });

  // ─── Test 5 : salaireNet = salaireBrut total - cotisations salariales - impôt ─

  it("5. salaireNet = salaireBrutTotal - cotisationsSalariales - impôtRevenu", () => {
    const bulletin = calculerBulletinPaie(inputBase("TOGO", 350_000));

    const netAttendu = Math.max(
      0,
      bulletin.salaireBrutTotal -
        bulletin.cotisationsSalarialesTotal -
        bulletin.impôtRevenu
    );
    expect(bulletin.salaireNetXOF).toBe(netAttendu);
  });

  // ─── Test 6 : Traitement par lots (Batch) ─────────────────────────────────

  it("6. calculerLivreDePaieBatch : consolide correctement l'effectif et l'OD de paie", () => {
    const batch = calculerLivreDePaieBatch([
      { matricule: "EMP-01", nomComplet: "Amadou Diallo", input: inputBase("SENEGAL", 500_000) },
      { matricule: "EMP-02", nomComplet: "Fatou Traoré", input: inputBase("SENEGAL", 400_000) },
    ]);

    expect(batch.effectif).toBe(2);
    expect(batch.totalBrutXOF).toBe(900_000);
    expect(batch.totalNetAPayerXOF).toBeGreaterThan(0);
    expect(batch.odPaieConsolidee.length).toBeGreaterThanOrEqual(4);
    const od661 = batch.odPaieConsolidee.find((od: any) => od.compte === "661");
    expect(od661?.débitXOF).toBe(900_000);
  });
});
