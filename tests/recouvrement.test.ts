import { describe, expect, it } from "vitest";
import { balanceAgee, delaiMoyenPaiement, messageRecouvrement, niveauDu, relanceAFaire } from "@/lib/relances/recouvrement";

const now = new Date("2027-03-01T08:00:00Z");
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const f = (id: string, due: string, total: number) => ({ id, clientId: "c", invoiceNumber: id, dueDate: d(due), total });

describe("recouvrement des honoraires", () => {
  it("niveaux par ancienneté", () => {
    expect([0, 1, 15, 30, 60].map(niveauDu)).toEqual([0, 1, 2, 3, 4]);
  });
  it("relance à faire : respecte promesse, délai de 7 jours et niveau déjà atteint", () => {
    expect(relanceAFaire(f("a", "2027-02-10", 100), undefined, now)).toBe(1);
    expect(relanceAFaire(f("a", "2026-10-01", 100), undefined, now)).toBe(1);
    expect(relanceAFaire(f("a", "2026-10-01", 100), { niveau: 2, derniereRelance: d("2027-02-01"), promesseLe: null }, now)).toBe(3);
    expect(relanceAFaire(f("a", "2027-02-10", 100), { niveau: 2, derniereRelance: d("2027-02-20"), promesseLe: null }, now)).toBeNull();
    expect(relanceAFaire(f("a", "2027-02-10", 100), { niveau: 1, derniereRelance: d("2027-02-27"), promesseLe: null }, now)).toBeNull();
    expect(relanceAFaire(f("a", "2027-02-10", 100), { niveau: 1, derniereRelance: null, promesseLe: d("2027-03-05") }, now)).toBeNull();
  });
  it("balance âgée et délai moyen", () => {
    const b = balanceAgee([f("a", "2027-03-10", 100), f("b", "2027-02-20", 200), f("c", "2026-12-01", 300)], now);
    expect(b).toMatchObject({ aEchoir: 100, j0_30: 200, j61_90: 300, total: 600 });
    expect(delaiMoyenPaiement([{ issueDate: d("2027-01-01"), paidDate: d("2027-01-31") }, { issueDate: d("2027-01-01"), paidDate: d("2027-01-11") }])).toBe(20);
  });
  it("message gradué avec lien de paiement", () => {
    const m = messageRecouvrement({ niveau: 4, nomClient: "X", nomCabinet: "Y", factures: [f("F-1", "2026-12-01", 300000)], lienPaiement: "https://p/portal/t", maintenant: now });
    expect(m.sujet).toBe("Mise en demeure de payer");
    expect(m.texte).toContain("https://p/portal/t");
    expect(m.texte).toContain("300 000 FCFA");
  });
});
