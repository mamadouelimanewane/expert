import { describe, expect, it } from "vitest";
import { analyserMission, synthese, type MissionEntree, type Temps } from "@/lib/production/encours";

const auj = new Date("2026-12-17T00:00:00Z");
const t = (id: string, jour: string, duree: number, statut: Temps["statut"], facture = false, cout: number | null = 10_000): Temps => ({ id, date: new Date(`${jour}T00:00:00Z`), duree, statut, facture, coutHoraire: cout });
const mission = (o: Partial<MissionEntree> = {}): MissionEntree => ({ id: "m", titre: "Tenue 2026", client: "SARL X", type: "TENUE_COMPTABLE", statut: "IN_PROGRESS", debut: new Date("2026-10-01"), echeance: new Date("2027-01-31"), heuresBudget: 100, tauxHoraire: 25_000, forfait: null, ...o });

describe("encours non facturé", () => {
  it("valorise au taux horaire les heures validées non facturées et mesure leur ancienneté", () => {
    const a = analyserMission(mission(), [t("1", "2026-10-10", 10, "APPROVED"), t("2", "2026-11-20", 5, "SUBMITTED"), t("3", "2026-10-05", 8, "INVOICED", true), t("4", "2026-12-15", 2, "DRAFT")], auj);
    expect(a.heuresEncours).toBe(15);
    expect(a.valeurEncours).toBe(375_000);
    expect(a.ancienneteJours).toBe(68);
    expect(a.entreesAFacturer).toEqual(["1", "2"]);
    expect(a.alertes.map((x) => x.niveau)).toContain("ROUGE");
    expect(a.alertes.some((x) => /pas encore soumises/.test(x.texte))).toBe(true);
  });

  it("au forfait : prorata de l'avancement moins ce qui est déjà facturé", () => {
    const a = analyserMission(mission({ tauxHoraire: null, forfait: 2_000_000 }), [t("1", "2026-11-01", 30, "INVOICED", true), t("2", "2026-12-01", 20, "APPROVED")], auj);
    expect(a.valeurProduite).toBe(1_000_000);
    expect(a.valeurEncours).toBe(400_000);
  });

  it("dépassement : budget consommé plus vite que le temps", () => {
    const a = analyserMission(mission(), [t("1", "2026-11-01", 80, "APPROVED")], auj);
    expect(a.consommation).toBe(80);
    expect(a.avancementTemps).toBe(63);
    expect(a.alertes[0]).toMatchObject({ niveau: "ORANGE" });
    expect(a.projection).toBeGreaterThan(100);
    expect(analyserMission(mission(), [t("1", "2026-11-01", 120, "APPROVED")], auj).alertes[0].texte).toMatch(/Budget dépassé/);
  });

  it("synthèse par ancienneté", () => {
    const s = synthese([
      analyserMission(mission(), [t("1", "2026-12-10", 4, "APPROVED")], auj),
      analyserMission(mission({ id: "n" }), [t("2", "2026-08-01", 4, "APPROVED")], auj),
    ]);
    expect(s.encours).toBe(200_000);
    expect(s.tranches["0-30"]).toBe(100_000);
    expect(s.tranches["+90"]).toBe(100_000);
  });
});
