import { describe, expect, it } from "vitest";
import { carteChaleur, cycleDe, estMontantRond, lireCsvEcritures, scorerEcritures, type EcritureAuditee } from "@/lib/audit/score-ecritures";

const base = (i: number, extra: Partial<EcritureAuditee> = {}): EcritureAuditee => ({
  id: `E${i}`, date: "2026-03-11", libelle: `Facture fournisseur ${i}`, montant: 120_000 + i * 137, debitCompte: "601100", creditCompte: "401000", ...extra,
});

describe("score de risque des écritures", () => {
  it("reconnaît les montants ronds et les cycles", () => {
    expect(estMontantRond(5_000_000)).toBe(true);
    expect(estMontantRond(5_000_137)).toBe(false);
    expect(cycleDe({ debitCompte: "521000", creditCompte: "701000" })).toBe("Ventes");
    expect(cycleDe({ debitCompte: "661000", creditCompte: "521000" })).toBe("Personnel");
  });

  it("note plus haut une écriture suspecte qu'une écriture courante", () => {
    const ecritures = Array.from({ length: 60 }, (_, i) => base(i));
    ecritures.push(base(99, { id: "SUSPECTE", date: "2026-12-27", libelle: "Divers", montant: 9_000_000, debitCompte: "601100", creditCompte: "521000", source: "MANUAL" }));
    const r = scorerEcritures(ecritures, { finExercice: "2026-12-31" });
    expect(r[0].id).toBe("SUSPECTE");
    const codes = r[0].indicateurs.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["WEEKEND", "ROND", "CUTOFF", "ATYPIQUE", "LIBELLE", "MANUELLE_TRESO"]));
    expect(r[0].assertions).toContain("Séparation des exercices");
    expect(carteChaleur(r).find((l) => l.cycle === "Achats")?.["60+"]).toBe(1);
  });

  it("détecte les doublons", () => {
    const r = scorerEcritures([base(1, { id: "A", montant: 55_000 }), base(1, { id: "B", montant: 55_000 })], { finExercice: "2026-12-31" });
    expect(r.every((e) => e.indicateurs.some((i) => i.code === "DOUBLON"))).toBe(true);
  });

  it("lit un FEC", () => {
    const csv = "JournalCode;EcritureNum;EcritureDate;CompteNum;EcritureLib;Debit;Credit\nAC;1;20260311;601100;Achat;100000,00;0\nAC;1;20260311;401000;Achat;0;100000,00\n";
    expect(lireCsvEcritures(csv)).toEqual([{ id: "1", date: "2026-03-11", libelle: "Achat", montant: 100000, debitCompte: "601100", creditCompte: "401000" }]);
  });
});
