import { describe, expect, it } from "vitest";
import {
  determinerSeuils,
  evaluerConformiteOffre,
  genererPiecesAdministratives,
  type DossierMarchePublic,
} from "@/lib/ohada/marches-publics";

const dossierBase: DossierMarchePublic = {
  intitule: "Fourniture d'équipements informatiques pour le Ministère des Finances",
  typeMarche: "FOURNITURES",
  regime: "ARMP_SENEGAL",
  montantEstimatifXOF: 200_000_000,
  delaiExecutionJours: 60,
  cautionnementProvisoire: 2,
  cautionnementDefinitif: 5,
  criteresSelection: ["Capacité technique", "Capacité financière", "Expérience similaire"],
  soumisSeuil: "AOO",
};

describe("Conformateur d'offres Marchés Publics OHADA", () => {
  it("retourne GRE_A_GRE pour un montant de 3 000 000 XOF", () => {
    expect(determinerSeuils(3_000_000, "ARCOP_BURKINA")).toBe("GRE_A_GRE");
  });

  it("retourne AOO pour un montant de 100 000 000 XOF", () => {
    expect(determinerSeuils(100_000_000, "DGMP_COTE_IVOIRE")).toBe("AOO");
  });

  it("retourne AOI pour un montant de 600 000 000 XOF", () => {
    expect(determinerSeuils(600_000_000, "ARMP_SENEGAL")).toBe("AOI");
  });

  it("retourne au moins 7 pièces administratives pour un marché de TRAVAUX", () => {
    const pieces = genererPiecesAdministratives("TRAVAUX", "ARCOP_BURKINA");
    expect(pieces.length).toBeGreaterThanOrEqual(7);
    expect(pieces.some((p) => p.code === "PLAN_TRESO")).toBe(true);
  });

  it("calcule exactement le montant du cautionnement provisoire (200M * 2% = 4M XOF)", () => {
    const res = evaluerConformiteOffre(dossierBase);
    expect(res.montantCautionnementXOF).toBe(4_000_000);
    expect(res.delaiDepotMinJours).toBe(30);
    expect(res.checklistConformite.length).toBeGreaterThanOrEqual(10);
  });

  it("émet une alerte si le montant est >= 500M XOF mais la procédure n'est pas AOI", () => {
    const res = evaluerConformiteOffre({
      ...dossierBase,
      montantEstimatifXOF: 650_000_000,
      soumisSeuil: "AOO",
    });
    expect(res.typeProcedure).toBe("AOI");
    expect(res.alertes.some((a) => a.includes("AOI"))).toBe(true);
  });
});
