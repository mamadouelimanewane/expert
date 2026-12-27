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

import { calculerAgregats } from "@/lib/compta/agregats";

describe("journal regroupé par étapes", () => {
  it("chaque onglet appartient à une seule étape", () => {
    const s = readFileSync("src/app/comptabilite/journal/page.tsx", "utf8");
    const onglets = [...s.match(/const ONGLETS = \[([^\]]+)\]/)![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const bloc = s.slice(s.indexOf("const GROUPES_ONGLETS"), s.indexOf("];", s.indexOf("const GROUPES_ONGLETS")));
    const ranges = [...bloc.matchAll(/onglets: \[([^\]]+)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
    expect([...ranges].sort()).toEqual([...onglets].sort());
  });
});

describe("agrégats de la balance pour les simulateurs", () => {
  it("capital, réserves, report, résultat, CA, résultat d'exploitation", () => {
    const a = calculerAgregats([
      { compte: "101000", debit: 0, credit: 10_000_000 },
      { compte: "111000", debit: 0, credit: 1_000_000 },
      { compte: "121000", debit: 0, credit: 3_000_000 },
      { compte: "701100", debit: 0, credit: 50_000_000 },
      { compte: "601000", debit: 20_000_000, credit: 0 },
      { compte: "661000", debit: 10_000_000, credit: 0 },
      { compte: "671000", debit: 2_000_000, credit: 0 },
      { compte: "891000", debit: 4_000_000, credit: 0 },
    ]);
    expect(a).toMatchObject({ capital: 10_000_000, reserveLegale: 1_000_000, reportANouveau: 3_000_000, chiffreAffaires: 50_000_000, resultatExploitation: 20_000_000, resultatNet: 14_000_000, comptes: 8 });
  });
  it("les simulateurs fiscaux reprennent le dossier et ne sont plus figés sur des exemples", () => {
    for (const f of ["dividendes-ircm", "prix-transfert", "controle-defense"]) expect(readFileSync(`src/app/fiscalite/${f}/page.tsx`, "utf8"), f).toContain("<RepriseDossier");
    expect(readFileSync("src/app/fiscalite/prix-transfert/page.tsx", "utf8")).toContain("setFluxList");
    expect(readFileSync("src/app/api/compta/agregats/route.ts", "utf8")).toContain("OBJECT_ID.test(clientId)");
  });
});

describe("références juridiques vérifiées", () => {
  it("textes UEMOA à jour et articles OHADA confirmés", () => {
    const o = readFileSync("src/lib/ohada/obligations-legales.ts", "utf8");
    expect(o).toContain("Règlement 06/2024/CM/UEMOA");
    expect(o).toContain("Art. 269 AUSCGIE");
    expect(o).toContain("total du bilan supérieur à 125 millions FCFA");
    const n = readFileSync("src/lib/ohada/nexus-legal-core.ts", "utf8");
    expect(n).toContain("02/98/CM/UEMOA");
    expect(n).not.toContain("01/2008/CM/UEMOA relative au régime de la TVA");
    expect(readFileSync("src/lib/ohada/scanner-fiscal-predictif.ts", "utf8")).not.toMatch(/Art\. \d+/);
  });
});
