import { describe, expect, it } from "vitest";
import {
  MARQUE_PIECE_A_RECLAMER, lienWhatsApp, messageRelance, normaliserTelephoneSN, noteApresReception, pieceAReclamer, regrouperParClient,
} from "@/lib/relances/pieces-manquantes";

describe("relance des pièces manquantes", () => {
  it("normalise les numéros sénégalais", () => {
    expect(normaliserTelephoneSN("77 123 45 67")).toBe("221771234567");
    expect(normaliserTelephoneSN("+221 70 000 00 00")).toBe("221700000000");
    expect(normaliserTelephoneSN("00221781112233")).toBe("221781112233");
    expect(normaliserTelephoneSN("1234")).toBeNull();
    expect(normaliserTelephoneSN("221123")).toBeNull();
  });

  it("ne retient que les écritures marquées, groupées par client", () => {
    const g = regrouperParClient([
      { id: "1", clientId: "A", date: "2026-12-05", libelle: "Paiement Fall", montant: 5000, imputationNote: `Inconnu ${MARQUE_PIECE_A_RECLAMER}` },
      { id: "2", clientId: "A", date: "2026-12-01", libelle: "SENELEC", montant: 18500, imputationNote: `Énergie ${MARQUE_PIECE_A_RECLAMER}` },
      { id: "3", clientId: "B", date: "2026-12-02", libelle: "Vente", montant: 9000, imputationNote: "Vente présumée" },
    ]);
    expect([...g.keys()]).toEqual(["A"]);
    expect(g.get("A")!.map((p) => p.id)).toEqual(["2", "1"]);
  });

  it("rédige un message précis et tronque en gardant les plus gros montants", () => {
    const pieces = Array.from({ length: 12 }, (_, i) => ({ id: String(i), date: `2026-12-${String(i + 1).padStart(2, "0")}`, libelle: `Paiement ${i}`, montant: (i + 1) * 1000 }));
    const m = messageRelance({ nomClient: "Boutique Ndiaye", nomCabinet: "Cabinet Test", pieces });
    expect(m).toContain("les justificatifs de 12 paiements");
    expect(m).toContain("12 000 FCFA");
    expect(m).not.toContain("Paiement 0 ");
    expect(m).toContain("… et 2 autre(s)");
    expect(lienWhatsApp("221771234567", m)).toMatch(/^https:\/\/wa\.me\/221771234567\?text=Bonjour/);
  });

  it("trace la réception sans effacer la justification", () => {
    const n = noteApresReception(`Paiement non reconnu ${MARQUE_PIECE_A_RECLAMER}`, new Date("2026-12-16T10:00:00Z"));
    expect(n).toBe("Paiement non reconnu [PIÈCE REÇUE] 2026-12-16");
    expect(pieceAReclamer(n)).toBe(false);
  });
});
