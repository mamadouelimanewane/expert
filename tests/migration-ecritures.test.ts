import { describe, expect, it } from "vitest";
import {
  agregerEcritures,
  detecterExportEcritures,
  lireDate,
  lireMontant,
} from "@/lib/ohada/migration-ecritures";

describe("lireMontant", () => {
  it("lit les formats français et internationaux", () => {
    expect(lireMontant("1 250 000,50")).toBe(1250000.5);
    expect(lireMontant("1.250.000,50")).toBe(1250000.5);
    expect(lireMontant("1,250,000.50")).toBe(1250000.5);
    expect(lireMontant("1.250.000")).toBe(1250000);
    expect(lireMontant("(500)")).toBe(-500);
    expect(lireMontant("")).toBe(0);
    expect(lireMontant(42)).toBe(42);
    expect(lireMontant("abc")).toBeNull();
  });
});

describe("lireDate", () => {
  it("lit AAAAMMJJ, JJ/MM/AAAA, ISO et série Excel", () => {
    expect(lireDate("20251231")).toBe("2025-12-31");
    expect(lireDate("31/12/2025")).toBe("2025-12-31");
    expect(lireDate("2025-01-05")).toBe("2025-01-05");
    expect(lireDate(46022)).toBe("2025-12-31");
    expect(lireDate("32/13/2025")).toBeNull();
  });
});

describe("detecterExportEcritures", () => {
  it("reconnaît un FEC", () => {
    const d = detecterExportEcritures(["JournalCode", "JournalLib", "EcritureNum", "EcritureDate", "CompteNum", "CompteLib", "CompAuxNum", "PieceRef", "EcritureLib", "Debit", "Credit"]);
    expect(d.ok && d.source).toBe("FEC");
    if (d.ok) {
      expect(d.colonnes.compte).toBe(4);
      expect(d.colonnes.intituleCompte).toBe(5);
      expect(d.colonnes.libelle).toBe(8);
    }
  });

  it("reconnaît un export Montant + Sens (type Sage)", () => {
    const d = detecterExportEcritures(["Date", "Journal", "N° pièce", "Compte", "Libellé", "Montant", "Sens"]);
    expect(d.ok && d.source).toBe("Sage");
  });

  it("refuse une balance sans date", () => {
    const d = detecterExportEcritures(["Compte", "Intitulé", "Débit", "Crédit"]);
    expect(d.ok).toBe(false);
  });
});

describe("agregerEcritures", () => {
  const entete = ["Date", "Journal", "Pièce", "Compte", "Intitulé compte", "Libellé", "Débit", "Crédit"];
  const det = detecterExportEcritures(entete);
  if (!det.ok) throw new Error("détection");

  it("reconstitue une balance équilibrée et exclut l'après-clôture", () => {
    const r = agregerEcritures(
      [
        ["05/01/2025", "VT", "F001", "411000", "Clients", "Vente", "1 180 000", ""],
        ["05/01/2025", "VT", "F001", "701000", "Ventes", "Vente", "", "1 000 000"],
        ["05/01/2025", "VT", "F001", "443100", "TVA facturée", "Vente", "", "180 000"],
        ["10/02/2025", "BQ", "B01", "521000", "Banque", "Règlement", "1 180 000", ""],
        ["10/02/2025", "BQ", "B01", "411000", "", "Règlement", "", "1 180 000"],
        ["15/01/2026", "VT", "F099", "411000", "Clients", "Exercice suivant", "50 000", ""],
        ["TOTAL", "", "", "", "", "", "", ""],
      ],
      det.colonnes,
      "2025-12",
    );
    expect(r.nbEcritures).toBe(5);
    expect(r.nbEcrituresHorsPeriode).toBe(1);
    expect(r.totalDebit).toBe(r.totalCredit);
    expect(r.journaux).toEqual(["BQ", "VT"]);
    const clients = r.lignes.find((l) => l.numero === "411000");
    expect(clients).toMatchObject({ intitule: "Clients", debit: 1180000, credit: 1180000 });
    expect(r.piecesDesequilibrees).toHaveLength(0);
    expect(r.premiereDate).toBe("2025-01-05");
    expect(r.derniereDate).toBe("2025-02-10");
  });

  it("signale les rejets et les pièces déséquilibrées", () => {
    const r = agregerEcritures(
      [
        ["05/01/2025", "AC", "A1", "601000", "Achats", "Achat", "100", ""],
        ["05/01/2025", "AC", "A1", "401000", "Fournisseurs", "Achat", "", "90"],
        ["xx", "AC", "A2", "601000", "Achats", "Achat", "10", ""],
        ["05/01/2025", "AC", "A3", "ABC", "?", "Achat", "10", ""],
      ],
      det.colonnes,
      "2025-12",
    );
    expect(r.rejets).toHaveLength(2);
    expect(r.piecesDesequilibrees).toEqual([{ piece: "AC · A1", ecart: 10 }]);
  });

  it("gère Montant + Sens", () => {
    const d = detecterExportEcritures(["Date", "Journal", "Pièce", "Compte", "Libellé", "Montant", "Sens"]);
    if (!d.ok) throw new Error("détection");
    const r = agregerEcritures(
      [
        ["20250301", "CA", "C1", "571000", "Caisse", "5000", "D"],
        ["20250301", "CA", "C1", "701000", "Vente", "5000", "C"],
      ],
      d.colonnes,
      "2025-12",
    );
    expect(r.lignes.map((l) => [l.numero, l.debit, l.credit])).toEqual([
      ["571000", 5000, 0],
      ["701000", 0, 5000],
    ]);
  });
});

import { commissionPartenaire, PRIX_PME_MENSUEL, PRIX_TPE_MENSUEL } from "@/lib/commercial/offres";

describe("commissionPartenaire", () => {
  it("reverse 20 % des abonnements PME et TPE", () => {
    const r = commissionPartenaire(10, 4);
    expect(r.abonnements).toBe(10 * PRIX_PME_MENSUEL + 4 * PRIX_TPE_MENSUEL);
    expect(r.mensuelle).toBe(Math.round(r.abonnements * 0.2));
    expect(r.annuelle).toBe(r.mensuelle * 12);
    expect(commissionPartenaire(-3, 0).mensuelle).toBe(0);
  });
});
