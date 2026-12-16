import { describe, expect, it } from "vitest";
import {
  champ,
  confirmationSoldeFacture,
  construireDemandePaiement,
  invoiceIdDepuisReference,
  referenceExterne,
  statutVersus,
} from "@/lib/paiements/versus-protocole";

const INVOICE = "6b0c47e2a15805b0c7c69809";
const facture = { id: INVOICE, invoiceNumber: "FAC-2026-014", total: 295000.4, client: { companyName: "Agro Sud SA", email: "compta@agrosud.sn", phone: "+221770000000" } };

describe("Versus — références", () => {
  it("encode la facture dans une référence unique par tentative", () => {
    const a = referenceExterne(INVOICE, 1000);
    const b = referenceExterne(INVOICE, 2000);
    expect(a).not.toBe(b);
    expect(invoiceIdDepuisReference(a)).toBe(INVOICE);
    expect(invoiceIdDepuisReference("autre-chose")).toBeNull();
    expect(invoiceIdDepuisReference(42)).toBeNull();
  });
});

describe("Versus — demande de paiement", () => {
  it("construit le corps attendu, montant arrondi en XOF", () => {
    const corps = construireDemandePaiement(facture, { nomMarchand: "Cabinet Test", reference: "c360-x" });
    expect(corps).toMatchObject({ name: "Facture FAC-2026-014", merchant_name: "Cabinet Test", first_name: "Agro Sud SA", amount: 295000, currency: "XOF", external_reference: "c360-x", order_reference: "FAC-2026-014" });
    expect("service_id" in corps).toBe(false);
  });

  it("ajoute le service et le compte quand ils sont choisis", () => {
    const corps = construireDemandePaiement(facture, { nomMarchand: "C", reference: "r", serviceId: 3, numeroCompte: "771234567" });
    expect(corps).toMatchObject({ service_id: 3, payment_account_number: "771234567" });
  });
});

describe("Versus — confirmation avant de solder une facture", () => {
  const ref = referenceExterne(INVOICE, 5);
  const attendu = { referenceExterne: ref, invoiceId: INVOICE, totalTTC: 295000 };

  it("lit les champs, enveloppés ou non dans data", () => {
    expect(champ({ data: { status: "COMPLETED" } }, "status")).toBe("COMPLETED");
    expect(champ({ status: "FAILED" }, "status")).toBe("FAILED");
    expect(statutVersus("success")).toBe("COMPLETED");
    expect(statutVersus("bizarre")).toBe("INCONNU");
  });

  it("solde seulement un paiement complet, à la bonne référence, en XOF", () => {
    expect(confirmationSoldeFacture({ data: { status: "COMPLETED", external_reference: ref, amount: "295000", currency: "XOF" } }, attendu)).toEqual({ ok: true, montant: 295000 });
  });

  it("refuse un statut non abouti, une autre référence, un montant insuffisant ou une autre devise", () => {
    expect(confirmationSoldeFacture({ status: "PENDING", external_reference: ref, amount: 295000 }, attendu)).toMatchObject({ ok: false });
    expect(confirmationSoldeFacture({ status: "COMPLETED", external_reference: referenceExterne(INVOICE, 6), amount: 295000 }, attendu)).toMatchObject({ ok: false, raison: "référence partenaire différente" });
    expect(confirmationSoldeFacture({ status: "COMPLETED", external_reference: ref, amount: 100 }, attendu)).toMatchObject({ ok: false });
    expect(confirmationSoldeFacture({ status: "COMPLETED", external_reference: ref, amount: 295000, currency: "EUR" }, attendu)).toMatchObject({ ok: false, raison: "devise EUR" });
    expect(confirmationSoldeFacture({ status: "COMPLETED", external_reference: ref }, attendu)).toMatchObject({ ok: false, raison: "montant absent" });
  });
});
