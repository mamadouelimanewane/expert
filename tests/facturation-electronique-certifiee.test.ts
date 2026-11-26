import { describe, it, expect } from "vitest";
import {
  certifierFactureDGI,
  type FactureSourcePourCertification,
} from "@/lib/ohada/facturation-electronique-certifiee";

describe("Pack 25: Connecteur Facturation Électronique DGI Régionale", () => {
  it("certifie une facture e-MECeF Bénin avec ventilation des groupes A et B", () => {
    const factureBenin: FactureSourcePourCertification = {
      id: "fac-bj-01",
      numeroFacture: "FAC-2025-0012",
      dateEmission: "2025-05-20",
      pays: "BENIN_EMECEF",
      emetteur: {
        raisonSociale: "BENIN LOGISTIQUE SARL",
        nifOuNinea: "3201910293847",
        rccm: "RB/COT/19 B 24901",
        adresse: "Zone Industrielle Cotonou",
        telephone: "+229 21 30 00 00",
        nimMachineMecef: "MCF-01-SN-8849",
      },
      client: {
        raisonSociale: "GROUPE AGRO AFRIQUE",
        nifOuNinea: "3201509876543",
        estEntrepriseAssujettie: true,
      },
      lignes: [
        {
          designation: "Prestations d'entreposage",
          quantite: 1,
          prixUnitaireHTXOF: 1_000_000,
          tauxTVA: 0.18,
          groupeTaxation: "A_STANDARD",
          montantTotalHTXOF: 1_000_000,
          montantTVAXOF: 180_000,
          montantTotalTTCXOF: 1_180_000,
        },
        {
          designation: "Transport international exonéré",
          quantite: 1,
          prixUnitaireHTXOF: 500_000,
          tauxTVA: 0,
          groupeTaxation: "B_EXONERE",
          montantTotalHTXOF: 500_000,
          montantTVAXOF: 0,
          montantTotalTTCXOF: 500_000,
        },
      ],
    };

    const certif = certifierFactureDGI(factureBenin);
    expect(certif.estStrictementConforme).toBe(true);
    expect(certif.totaux.totalHTXOF).toBe(1_500_000);
    expect(certif.totaux.totalTVAXOF).toBe(180_000);
    expect(certif.totaux.totalTTCXOF).toBe(1_680_000);
    expect(certif.totaux.repartitionGroupes.groupeAStandardHT).toBe(1_000_000);
    expect(certif.totaux.repartitionGroupes.groupeBExonereHT).toBe(500_000);
    expect(certif.urlVerificationFiscale).toContain("dgi.bj");
    expect(certif.qrCodePayload).toContain("FISC|BENIN_EMECEF");
  });

  it("certifie une facture F-eDF Côte d'Ivoire avec CUF et signature fiscale", () => {
    const factureCI: FactureSourcePourCertification = {
      id: "fac-ci-02",
      numeroFacture: "FAC-CI-9988",
      dateEmission: "2025-05-20",
      pays: "COTE_IVOIRE_FEDF",
      emetteur: {
        raisonSociale: "ABIDJAN TECH SERVICES",
        nifOuNinea: "0102030405",
        rccm: "CI-ABJ-2020-B-12345",
        adresse: "Plateau Abidjan",
        telephone: "+225 27 20 00 00",
      },
      client: {
        raisonSociale: "SOCIETE COMMERCIALE DU SUD",
        estEntrepriseAssujettie: true,
      },
      lignes: [
        {
          designation: "Maintenance ERP Cabinet 360",
          quantite: 2,
          prixUnitaireHTXOF: 250_000,
          tauxTVA: 0.18,
          groupeTaxation: "A_STANDARD",
          montantTotalHTXOF: 500_000,
          montantTVAXOF: 90_000,
          montantTotalTTCXOF: 590_000,
        },
      ],
    };

    const certif = certifierFactureDGI(factureCI);
    expect(certif.estStrictementConforme).toBe(true);
    expect(certif.codeUniqueFactureFiscale).toContain("CUF-CI");
    expect(certif.urlVerificationFiscale).toContain("fedf.dgi.gouv.ci");
    expect(certif.signatureCryptographiqueSHA256).toContain("SIG-DGI");
  });

  it("rejette la certification si les mentions émetteur sont manquantes", () => {
    const factureInvalide: FactureSourcePourCertification = {
      id: "fac-err-03",
      numeroFacture: "FAC-000",
      dateEmission: "2025-05-20",
      pays: "SENEGAL_DGI",
      emetteur: {
        raisonSociale: "ENTREPRISE SANS IDENTIFIANT",
        nifOuNinea: "", // Manquant
        rccm: "", // Manquant
        adresse: "Dakar",
        telephone: "+221 33 000 00 00",
      },
      client: {
        raisonSociale: "CLIENT X",
        estEntrepriseAssujettie: false,
      },
      lignes: [],
    };

    const certif = certifierFactureDGI(factureInvalide);
    expect(certif.estStrictementConforme).toBe(false);
    expect(certif.erreursConformite.length).toBeGreaterThanOrEqual(2);
  });
});
