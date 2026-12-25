import { describe, expect, it } from "vitest";
import { empreinteSecret, normaliserOperations, nouveauSecret, secretValide } from "@/lib/banque/connexion";

describe("connexion bancaire", () => {
  it("secret haché et vérifié en temps constant", () => {
    const s = nouveauSecret();
    expect(secretValide(s, empreinteSecret(s))).toBe(true);
    expect(secretValide("autre", empreinteSecret(s))).toBe(false);
    expect(secretValide(null, empreinteSecret(s))).toBe(false);
  });
  it("normalise les opérations et rejette les illisibles", () => {
    const r = normaliserOperations([{ date: "2027-01-05T10:00:00Z", libelle: "Paiement Wave", montant: -2500, id: "tx1" }, { date: "2027-01-06", label: "Encaissement", amount: 10000 }, { date: "x", libelle: "", montant: 1 }]);
    expect(r.rejets).toBe(1);
    expect(r.operations).toEqual([{ date: "2027-01-05", libelle: "Paiement Wave", montant: 2500, sens: "OUT", reference: "tx1" }, { date: "2027-01-06", libelle: "Encaissement", montant: 10000, sens: "IN", reference: "" }]);
  });
});
