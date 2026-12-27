import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("@/lib/prisma", () => ({ prismaSystem: {}, prisma: {}, default: {} }));
import { alerteAEnvoyer, niveauBudget } from "@/lib/missions/alertes-budget";

describe("alertes de budget des missions", () => {
  it("seuils 80 % et 100 %", () => {
    expect(niveauBudget(70, 100)).toBe(0);
    expect(niveauBudget(80, 100)).toBe(80);
    expect(niveauBudget(120, 100)).toBe(100);
    expect(niveauBudget(50, 0)).toBe(0);
    expect(niveauBudget(50, null)).toBe(0);
  });
  it("une seule alerte par seuil, en montant", () => {
    expect(alerteAEnvoyer(80, 0)).toBe(true);
    expect(alerteAEnvoyer(80, 80)).toBe(false);
    expect(alerteAEnvoyer(100, 80)).toBe(true);
    expect(alerteAEnvoyer(80, 100)).toBe(false);
  });
  it("branchées sur la tâche quotidienne", () => {
    expect(readFileSync("src/app/api/webhooks/cron/quotidien/route.ts", "utf8")).toContain("alertesBudgetMissions()");
  });
});

describe("fonctions du journal accessibles par le menu", () => {
  it("le journal ouvre l'onglet demandé dans l'adresse", () => {
    const s = readFileSync("src/app/comptabilite/journal/page.tsx", "utf8");
    expect(s).toContain('q.get("onglet")');
  });
  it("les raccourcis pointent vers des onglets existants", () => {
    const journal = readFileSync("src/app/comptabilite/journal/page.tsx", "utf8");
    const onglets = [...journal.match(/const ONGLETS = \[([^\]]+)\]/)![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const slug = (o: string) => o.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    for (const f of ["comptabilite/ecritures-recurrentes", "comptabilite/lettrage", "comptabilite/balance", "comptabilite/periodes", "fiscalite/declaration-tva", "fiscalite/calendrier-dossier"]) {
      const cible = readFileSync(`src/app/${f}/page.tsx`, "utf8").match(/versOngletJournal\("([^"]+)"/)![1];
      expect(onglets.map(slug), f).toContain(cible);
    }
  });
});

describe("maquettes retirées", () => {
  it("plus de données fictives dans les connecteurs ni le portail TPE", () => {
    expect(readFileSync("src/app/comptabilite/connecteurs-factures/page.tsx", "utf8")).toContain('redirect("/comptabilite/pieces-a-reclamer")');
    const portail = readFileSync("src/app/portal/tpe-client/page.tsx", "utf8");
    expect(portail).not.toMatch(/DonneesDemo|Bientôt disponible|setTimeout\(\(\) => setUploadedFile/);
    expect(portail).toContain("/portal-link");
  });
  it("la sentinelle de budget n'utilise plus de dossier d'exemple", () => {
    expect(readFileSync("src/app/api/missions/budget-sentinel/route.ts", "utf8")).not.toContain("demoMetriques");
  });
});
