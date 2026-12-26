import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("@/lib/prisma", () => ({ prismaSystem: {}, prisma: {}, default: {} }));

import { codeValide, montantRemise, normaliserCode, remiseApplicable, type RegleCode } from "@/lib/saas/promo";
import { annonceVisible, avisADemander, scoreNps } from "@/lib/plateforme/annonces";
import { enRetard, statutApresMessage } from "@/lib/support/tickets";
import { lireEtat } from "@/lib/plateforme/maintenance";
import { erreursDe } from "@/lib/plateforme/taches";

const J = 86_400_000;
const m = new Date("2027-02-10T10:00:00Z");

describe("codes promo", () => {
  const r: RegleCode = { code: "ORDRE27", pourcentage: 20, offre: "PRO", periodicite: null, debut: new Date("2027-01-01"), fin: new Date("2027-03-01"), utilisationsMax: 2, actif: true };
  it("applique ou refuse selon offre, dates, utilisations", () => {
    expect(remiseApplicable(r, { offre: "PRO", periodicite: "ANNUEL", utilisations: 0 }, m)).toEqual({ ok: true, pourcentage: 20 });
    expect(remiseApplicable(r, { offre: "GOLD", periodicite: "ANNUEL", utilisations: 0 }, m).ok).toBe(false);
    expect(remiseApplicable(r, { offre: "PRO", periodicite: "ANNUEL", utilisations: 2 }, m).ok).toBe(false);
    expect(remiseApplicable(r, { offre: "PRO", periodicite: "ANNUEL", utilisations: 0 }, new Date("2027-03-02")).ok).toBe(false);
    expect(remiseApplicable({ ...r, actif: false }, { offre: "PRO", periodicite: "ANNUEL", utilisations: 0 }, m).ok).toBe(false);
    expect(remiseApplicable(null, { offre: "PRO", periodicite: "ANNUEL", utilisations: 0 }, m).ok).toBe(false);
  });
  it("calcule la remise et normalise le code", () => {
    expect(montantRemise(100_000, 20)).toEqual({ montant: 80_000, remise: 20_000 });
    expect(normaliserCode(" ordre 27 ")).toBe("ORDRE27");
    expect(codeValide("AB")).toBe(false);
    expect(codeValide("SALON-2027")).toBe(true);
  });
  it("le montant envoyé à Versus est recalculé côté serveur", () => {
    const s = readFileSync("src/app/api/saas/subscribe/route.ts", "utf8");
    expect(s).toContain("await evaluerCode(b.codePromo");
  });
});

describe("annonces et avis", () => {
  const a = { cible: "TOUS", cabinetCible: null, debut: new Date("2027-02-01"), fin: null, active: true };
  const c = { id: "c1", essai: false, offre: "PRO", payant: true };
  it("ciblage et période", () => {
    expect(annonceVisible(a, c, m)).toBe(true);
    expect(annonceVisible({ ...a, cible: "ESSAIS" }, c, m)).toBe(false);
    expect(annonceVisible({ ...a, cible: "PAYANTS" }, c, m)).toBe(true);
    expect(annonceVisible({ ...a, cible: "CABINET", cabinetCible: "c2" }, c, m)).toBe(false);
    expect(annonceVisible({ ...a, fin: new Date("2027-02-05") }, c, m)).toBe(false);
    expect(annonceVisible({ ...a, debut: new Date("2027-03-01") }, c, m)).toBe(false);
  });
  it("avis demandé aux administrateurs après 30 jours puis tous les 6 mois", () => {
    expect(avisADemander("ADMIN", new Date(m.getTime() - 40 * J), null, m)).toBe(true);
    expect(avisADemander("ADMIN", new Date(m.getTime() - 10 * J), null, m)).toBe(false);
    expect(avisADemander("EXPERT", new Date(m.getTime() - 40 * J), null, m)).toBe(false);
    expect(avisADemander("ADMIN", new Date(m.getTime() - 400 * J), new Date(m.getTime() - 100 * J), m)).toBe(false);
  });
  it("score NPS", () => {
    expect(scoreNps([10, 9, 8, 6, 0])).toEqual({ score: 0, promoteurs: 2, passifs: 1, detracteurs: 2 });
    expect(scoreNps([]).score).toBeNull();
  });
});

describe("support", () => {
  it("statuts après message", () => {
    expect(statutApresMessage("OUVERT", "SUPPORT", false)).toBe("ATTENTE_CLIENT");
    expect(statutApresMessage("ATTENTE_CLIENT", "CLIENT", false)).toBe("OUVERT");
    expect(statutApresMessage("OUVERT", "SUPPORT", true)).toBe("EN_COURS");
    expect(statutApresMessage("RESOLU", "CLIENT", false)).toBe("OUVERT");
  });
  it("délai de première réponse selon la priorité", () => {
    const t = { priorite: "URGENTE", createdAt: new Date(m.getTime() - 5 * 3_600_000), premiereReponseLe: null, statut: "OUVERT" };
    expect(enRetard(t, m)).toBe(true);
    expect(enRetard({ ...t, priorite: "NORMALE" }, m)).toBe(false);
    expect(enRetard({ ...t, premiereReponseLe: m }, m)).toBe(false);
  });
  it("le cabinet ne voit jamais les notes internes", () => {
    expect(readFileSync("src/app/api/support/[id]/route.ts", "utf8")).toContain("interne: false");
  });
});

describe("maintenance et tâches", () => {
  it("lecture seule seulement quand la maintenance est active", () => {
    expect(lireEtat(null).lectureSeule).toBe(false);
    expect(lireEtat({ active: true }).lectureSeule).toBe(true);
    expect(lireEtat({ active: false, lectureSeule: true }).lectureSeule).toBe(false);
    expect(readFileSync("src/lib/prisma.ts", "utf8")).toContain("throw new MaintenanceEnCours");
  });
  it("relève les étapes en erreur d'une tâche", () => {
    expect(erreursDe({ at: "x", a: { erreur: "boum" }, b: 3 })).toEqual(["a : boum"]);
  });
  it("les actions d'écriture du back-office restent réservées aux administrateurs", () => {
    for (const f of ["src/app/api/backoffice/facturation/route.ts", "src/app/api/backoffice/export/route.ts"]) {
      const s = readFileSync(f, "utf8");
      expect(s).toMatch(/export async function (POST|GET)\(req: Request\) \{\n  const \{ session, denied \} = await requireOperateur\(\);/);
    }
  });
});
