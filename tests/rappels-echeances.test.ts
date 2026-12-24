import { describe, expect, it } from "vitest";
import { declarationsARappeler, facturesARappeler, messageRappel, rappelRecent } from "@/lib/relances/echeances-clients";

const now = new Date("2027-01-10T08:00:00Z");
const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe("rappels d'échéances aux clients", () => {
  it("retient les déclarations non déposées proches ou en retard", () => {
    const r = declarationsARappeler([
      { id: "a", clientId: "c", type: "TVA", period: "2026-12", dueDate: d("2027-01-15"), status: "DRAFT" },
      { id: "b", clientId: "c", type: "TVA", period: "2026-11", dueDate: d("2026-12-15"), status: "PENDING" },
      { id: "x", clientId: "c", type: "IS", period: "2026", dueDate: d("2027-01-14"), status: "SUBMITTED" },
      { id: "y", clientId: "c", type: "TVA", period: "2027-01", dueDate: d("2027-02-15"), status: "DRAFT" },
    ], now, 5);
    expect(r.map((o) => o.id)).toEqual(["a", "b"]);
    expect(r[1]).toMatchObject({ enRetard: true });
  });
  it("retient les factures envoyées échues", () => {
    const r = facturesARappeler([
      { id: "f1", clientId: "c", invoiceNumber: "F-1", dueDate: d("2027-01-01"), total: 100000, status: "SENT" },
      { id: "f2", clientId: "c", invoiceNumber: "F-2", dueDate: d("2027-01-20"), total: 50000, status: "SENT" },
      { id: "f3", clientId: "c", invoiceNumber: "F-3", dueDate: d("2026-12-01"), total: 50000, status: "PAID" },
    ], now);
    expect(r.map((o) => o.id)).toEqual(["f1"]);
  });
  it("rédige un message unique", () => {
    const objets = [...declarationsARappeler([{ id: "a", clientId: "c", type: "TVA", period: "2026-12", dueDate: d("2027-01-15"), status: "DRAFT" }], now, 5), ...facturesARappeler([{ id: "f1", clientId: "c", invoiceNumber: "F-1", dueDate: d("2027-01-01"), total: 100000, status: "SENT" }], now)];
    const m = messageRappel({ nomClient: "SARL Teranga", nomCabinet: "Cabinet Diop", objets });
    expect(m.sujet).toBe("Vos échéances et factures en attente");
    expect(m.texte).toContain("15/01/2027");
    expect(m.texte).toContain("100 000 FCFA");
  });
  it("ne relance pas deux fois la même semaine", () => {
    expect(rappelRecent([{ createdAt: new Date("2027-01-07T08:00:00Z") }], now)).toBe(true);
    expect(rappelRecent([{ createdAt: new Date("2027-01-02T08:00:00Z") }], now)).toBe(false);
  });
});

import { existsSync, readFileSync } from "node:fs";
describe("rappels — câblage", () => {
  it("écran, API et tâche quotidienne", () => {
    expect(existsSync("src/app/clients/rappels/page.tsx")).toBe(true);
    expect(readFileSync("src/app/api/webhooks/cron/quotidien/route.ts", "utf8")).toContain("rappelsAutomatiques");
    expect(readFileSync("src/components/layout/Sidebar.tsx", "utf8")).toContain("/clients/rappels");
  });
});

describe("rappels — lien de dépôt du portail", () => {
  it("ajoute le lien quand le portail est ouvert", () => {
    const objets = declarationsARappeler([{ id: "a", clientId: "c", type: "TVA", period: "2026-12", dueDate: new Date("2027-01-15T00:00:00Z"), status: "DRAFT" }], new Date("2027-01-10T08:00:00Z"), 5);
    expect(messageRappel({ nomClient: "X", nomCabinet: "Y", objets, lienDepot: "https://exemple/portal/abc" }).texte).toContain("https://exemple/portal/abc");
  });
});
