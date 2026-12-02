import { describe, expect, it } from "vitest";
import { validerLiassePourEDI, genererXmlEdiLiasse, type AgregationLiasseEDI } from "@/lib/ohada/dgi-edi-validator";

const BASE: AgregationLiasseEDI = {
  pays: "SN",
  raisonSociale: "SAHEL CONSTRUCTION SA",
  identifiantFiscal: "004819201 2G3",
  exercice: 2025,
  totalActifNet: 500_000_000,
  totalPassifNet: 500_000_000,
  resultatNetBilan: 40_000_000,
  resultatNetCdR: 40_000_000,
  chiffreAffairesHT: 900_000_000,
  tvaCollectee: 162_000_000,
  tvaDeclareeAnnee: 162_000_000,
  tresorerieClotureBilan: 55_000_000,
  tresorerieClotureTFT: 55_000_000,
  immobilisationsBrutes: 250_000_000,
  amortissementsCumules: 90_000_000,
  capitalSocial: 100_000_000,
  capitauxPropres: 200_000_000,
};

describe("validateur bloquant pré-dépôt DGI & export XML EDI", () => {
  it("autorise le dépôt EDI lorsque tous les contrôles sont équilibrés", () => {
    const res = validerLiassePourEDI(BASE);
    expect(res.estEligibleDepot).toBe(true);
    expect(res.nbBloquants).toBe(0);
    expect(res.nbAlertes).toBe(0);
    const xml = genererXmlEdiLiasse(BASE);
    expect(xml).toContain("<LiasseSYSCOHADA");
    expect(xml).toContain("ETAX-DGID-SENEGAL");
  });

  it("bloque le dépôt en cas de déséquilibre Actif/Passif ou amortissement excessif", () => {
    const res = validerLiassePourEDI({
      ...BASE,
      totalPassifNet: 499_000_000,
      amortissementsCumules: 260_000_000,
    });
    expect(res.estEligibleDepot).toBe(false);
    expect(res.nbBloquants).toBe(2);
  });
});
