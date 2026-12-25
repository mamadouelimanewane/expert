import { describe, expect, it } from "vitest";
import { controlesRevision } from "@/lib/compta/revision";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
let n = 0;
const l = (ecritureId: string, compte: string, debit: number, credit: number, date = "2027-03-01", extra: object = {}) => ({ id: `l${n++}`, ecritureId, compte, debit, credit, date: d(date), libelle: "x", ...extra });

describe("contrôles de révision", () => {
  it("détecte les anomalies usuelles", () => {
    const lignes = [
      l("e1", "571100", 0, 50000), l("e1", "601100", 50000, 0),
      l("e2", "411100", 1000000, 0, "2026-06-01"), l("e2", "701100", 0, 1000000, "2026-06-01"),
      l("e3", "471000", 20000, 0), l("e3", "521100", 0, 20000),
      l("e4", "241000", 5000000, 0), l("e4", "401100", 0, 5000000, "2027-03-01", { tiersId: "f" }),
      l("e5", "601100", 10000, 0), l("e5", "521100", 0, 10000),
      l("e6", "601100", 10000, 0), l("e6", "521100", 0, 10000),
    ];
    const ecritures = ["e1", "e2", "e3", "e4"].map((id) => ({ id, journal: "OD", numero: 1, date: d("2027-03-01"), piece: id, libelle: id, origine: "SAISIE" }))
      .concat(["e5", "e6"].map((id, i) => ({ id, journal: "BQ", numero: i + 1, date: d("2027-03-02"), piece: "F9", libelle: "Achat", origine: "SAISIE" })));
    const codes = controlesRevision({ lignes, ecritures, brouillons: 2, moisClos: [], moisEcoules: ["2027-01", "2027-02"], maintenant: d("2027-03-15") }).map((a) => a.code);
    expect(codes[0]).toBe("SENS_Caisse créditrice");
    for (const c of ["ATTENTE", "TVA_CA", "SANS_TIERS", "VIEUX_TIERS", "DOTATIONS", "DOUBLONS", "BROUILLONS", "PERIODES", "SENS_Banque créditrice"]) expect(codes).toContain(c);
    expect(codes).not.toContain("BALANCE");
  });
});
