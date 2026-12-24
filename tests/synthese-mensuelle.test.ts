import { describe, expect, it } from "vitest";
import { messageSynthese, syntheseMensuelle } from "@/lib/compta/synthese-mensuelle";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const lignes = [
  { compte: "521", debit: 1_000_000, credit: 0, date: d("2027-01-01") }, { compte: "101", debit: 0, credit: 1_000_000, date: d("2027-01-01") },
  { compte: "411", debit: 500_000, credit: 0, date: d("2027-01-10") }, { compte: "701", debit: 0, credit: 500_000, date: d("2027-01-10") },
  { compte: "411", debit: 800_000, credit: 0, date: d("2027-02-10") }, { compte: "701", debit: 0, credit: 800_000, date: d("2027-02-10") },
  { compte: "601", debit: 300_000, credit: 0, date: d("2027-02-12") }, { compte: "401", debit: 0, credit: 300_000, date: d("2027-02-12") },
  { compte: "521", debit: 500_000, credit: 0, date: d("2027-02-20") }, { compte: "411", debit: 0, credit: 500_000, date: d("2027-02-20") },
  { compte: "701", debit: 0, credit: 999, date: d("2027-03-02") }, { compte: "411", debit: 999, credit: 0, date: d("2027-03-02") },
];
describe("synthèse mensuelle", () => {
  it("activité, cumul, trésorerie et tiers à la fin du mois", () => {
    const s = syntheseMensuelle(lignes, "2027-02");
    expect(s.duMois).toMatchObject({ ca: 800_000, charges: 300_000, resultat: 500_000 });
    expect(s.moisPrecedent?.ca).toBe(500_000);
    expect(s.cumul.ca).toBe(1_300_000);
    expect(s).toMatchObject({ tresorerie: 1_500_000, creancesClients: 800_000, dettesFournisseurs: 300_000 });
    expect(messageSynthese({ nomClient: "X", nomCabinet: "Y", s }).texte).toContain("+60 %");
  });
});
