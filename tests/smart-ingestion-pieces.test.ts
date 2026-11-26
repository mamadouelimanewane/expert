import { describe, it, expect } from "vitest";
import {
  analyserPieceJustificative,
  calculerSyntheseBatch,
  type PieceJustificativeBrute,
} from "@/lib/ohada/smart-ingestion-pieces";

describe("Pack 22: Smart Ingestion & WhatsApp OCR Pipeline", () => {
  it("extrait correctement une facture carburant avec exclusion de TVA", () => {
    const pieceCarburant: PieceJustificativeBrute = {
      id: "pc-001",
      source: "WHATSAPP",
      nomFichier: "recu_total_essence.jpg",
      tailleKo: 420,
      dateReception: "2025-05-12T09:30:00Z",
      expediteurTelephone: "+221770000000",
      texteOcrDetecte: "TOTALENERGIES NIF: 001294829 Station Almadies Carburant Super 45000 FCFA Total: 45000",
    };

    const res = analyserPieceJustificative(pieceCarburant);
    expect(res.fournisseur).toBe("TOTALENERGIES MARKETING");
    expect(res.compteChargeSuggere).toBe("606100");
    expect(res.tvaDeductible).toBe(false);
    expect(res.montantTTC).toBe(45000);
    expect(res.montantHT).toBe(45000); // Pas de déduction de TVA
    expect(res.montantTVA).toBe(0);
    expect(res.nifRccmDetecte).toBe("001294829");
  });

  it("extrait une facture télécom avec TVA déductible et ventilation SYSCOHADA équilibrée", () => {
    const pieceTelecom: PieceJustificativeBrute = {
      id: "pc-002",
      source: "SCAN_PORTAIL",
      nomFichier: "facture_orange_fibre.pdf",
      tailleKo: 1200,
      dateReception: "2025-05-14T11:00:00Z",
      texteOcrDetecte: "SONATEL ORANGE NIF: 998877665 Facture Internet Fibre Total: 59000 FCFA",
    };

    const res = analyserPieceJustificative(pieceTelecom);
    expect(res.compteChargeSuggere).toBe("624100");
    expect(res.tvaDeductible).toBe(true);
    expect(res.montantTTC).toBe(59000);
    expect(res.montantHT).toBe(50000);
    expect(res.montantTVA).toBe(9000);

    // Vérification de l'équilibre Débit = Crédit
    const totalDebit = res.ecritureProposee.reduce((s, l) => s + l.debit, 0);
    const totalCredit = res.ecritureProposee.reduce((s, l) => s + l.credit, 0);
    expect(totalDebit).toBe(totalCredit);
    expect(totalDebit).toBe(59000);
  });

  it("calcule la synthèse globale d'un lot de pièces", () => {
    const pieces: PieceJustificativeBrute[] = [
      {
        id: "p-1",
        source: "WHATSAPP",
        nomFichier: "orange.jpg",
        tailleKo: 200,
        dateReception: "2025-05-10",
        texteOcrDetecte: "Orange Internet Total 59000 NIF: 12345",
      },
      {
        id: "p-2",
        source: "EMAIL",
        nomFichier: "total.png",
        tailleKo: 150,
        dateReception: "2025-05-10",
        texteOcrDetecte: "Total Carburant Total 45000 NIF: 67890",
      },
    ];

    const analyses = pieces.map(analyserPieceJustificative);
    const synthese = calculerSyntheseBatch(analyses);

    expect(synthese.totalPieces).toBe(2);
    expect(synthese.totalMontantTTC).toBe(104000);
    expect(synthese.totalTvaRecuperable).toBe(9000);
    expect(synthese.tauxAutomatisationPourcent).toBe(100);
  });
});
