import { defineConfig } from "@playwright/test";

// Parcours de bout en bout, en LECTURE SEULE, sur la session de démonstration (aucune écriture).
// Cible : E2E_BASE_URL (déploiement à tester), sinon la production.
export default defineConfig({
  testDir: ".",
  timeout: 60_000,
  retries: 1,
  workers: 2,
  reporter: [["list"], ["html", { open: "never", outputFolder: "rapport" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "https://expert-pi.vercel.app",
    locale: "fr-FR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
