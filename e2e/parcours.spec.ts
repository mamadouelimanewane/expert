import { expect, test, type Page } from "@playwright/test";

// Les 10 parcours métier essentiels + les pages publiques. Chaque écran doit s'ouvrir sans page d'erreur
// et sans réponse serveur 5xx. Aucun bouton d'enregistrement n'est cliqué : rien n'est écrit en base.

const ERREURS = ["Cet écran a rencontré un problème", "Cabinet 360 rencontre un problème", "Erreur 404", "Erreur serveur"];

async function ouvrir(page: Page, chemin: string) {
  const echecs: string[] = [];
  page.on("response", (r) => { if (r.status() >= 500 && r.url().includes("/api/")) echecs.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto(chemin);
  await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => undefined);
  await expect(page.getByText("Ouverture de l'écran…")).toHaveCount(0, { timeout: 20_000 });
  for (const e of ERREURS) await expect(page.getByText(e, { exact: false }), `${chemin} affiche « ${e} »`).toHaveCount(0);
  expect(echecs, `${chemin} : appels serveur en erreur`).toEqual([]);
}

test.describe("pages publiques", () => {
  for (const chemin of ["/", "/login", "/couverture", "/verifier-certificat", "/statut", "/securite"]) {
    test(`s'ouvre : ${chemin}`, async ({ page }) => { await ouvrir(page, chemin); });
  }
  test("la connexion se traduit en anglais", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("combobox", { name: "Langue" }).selectOption("en");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("parcours métier (démonstration)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Visiter la démonstration sans compte" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
  });

  const PARCOURS: [string, string][] = [
    ["Tenir un dossier", "/comptabilite/journal"],
    ["Déclarer la TVA", "/fiscalite/declaration-tva"],
    ["Faire la paie", "/payroll"],
    ["Clôturer le mois", "/comptabilite/cloture-mensuelle"],
    ["Produire la liasse", "/comptabilite/export-liasse"],
    ["Facturer les honoraires", "/billing"],
    ["Suivre les clients", "/clients"],
    ["Commissariat aux comptes", "/cac/dossiers"],
    ["Importer un relevé", "/comptabilite/releves-bancaires"],
    ["Lettre de mission", "/lettres-mission"],
    ["Packs sectoriels", "/secteurs/packs"],
    ["Aujourd'hui", "/bi"],
  ];
  for (const [nom, chemin] of PARCOURS) {
    test(`${nom} (${chemin})`, async ({ page }) => { await ouvrir(page, chemin); });
  }
});
