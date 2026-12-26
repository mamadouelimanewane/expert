import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { calculerBusinessPlan, hypothesesVierges, scenarios, sensibilites, tableauEmprunt, tri, type Hypotheses } from "@/lib/conseil/business-plan";
import { hypothesesSchema, lireHypotheses } from "@/lib/conseil/business-plan-schema";
import { classeurBusinessPlan } from "@/lib/conseil/business-plan-classeur";
import { promptRedaction } from "@/lib/conseil/business-plan-redaction";

// Boulangerie : 300 jours × 400 pains à 150 F, coût variable 40 %, loyer 1,2 M, deux salariés, four 6 M sur 5 ans,
// apport 3 M, emprunt 5 M à 10 % sur 4 ans avec un an de différé.
function boulangerie(): Hypotheses {
  const h = hypothesesVierges(2027, "BJ");
  h.general.tauxIS = 30; h.general.tauxActualisation = 12; h.general.chargesSelonPaie = false; h.general.tauxChargesPatronales = 20;
  h.revenus = [{ libelle: "Pain", mode: "UNITES", quantite: 120_000, frequence: 1, prix: 150, taux: 100, croissanceVolume: [10, 5], croissancePrix: 0, coutVariablePct: 40 }];
  h.chargesFixes = [{ libelle: "Loyer", nature: "EXTERNES", montant: 1_200_000, croissance: 0 }, { libelle: "Patente", nature: "IMPOTS_TAXES", montant: 100_000, croissance: 0 }];
  h.personnel = [{ intitule: "Boulanger", effectifs: [2], salaireBrutMensuel: 100_000, moisPayes: 12, croissance: 0, cadre: false }];
  h.investissements = [{ libelle: "Four", montant: 6_000_000, annee: 0, dureeAmortissement: 5 }];
  h.financement.apports = [{ libelle: "Apport", montant: 3_000_000, annee: 0 }];
  h.financement.emprunts = [{ libelle: "Prêt", montant: 5_000_000, annee: 0, tauxAnnuel: 10, dureeAnnees: 4, differeAnnees: 1 }];
  h.bfr = { delaiClientsJours: 0, delaiFournisseursJours: 30, stockJoursAchats: 10 };
  return h;
}

describe("modèle financier", () => {
  const h = boulangerie();
  const res = calculerBusinessPlan(h);
  it("compte de résultat de l'année 1", () => {
    const a = res.annees[1];
    expect(a.ca).toBe(18_000_000);
    expect(a.coutVariable).toBe(7_200_000);
    expect(a.personnel).toBe(2_880_000); // 2 × 100 000 × 12 × 1,2
    expect(a.ebe).toBe(18_000_000 - 7_200_000 - 1_300_000 - 2_880_000);
    expect(a.dotations).toBe(1_200_000);
    expect(a.interets).toBe(500_000);
    expect(a.remboursements).toBe(0); // différé
    expect(res.annees[2].ca).toBe(19_800_000);
    expect(res.annees[3].ca).toBe(20_790_000);
  });
  it("bilan équilibré chaque année, trésorerie issue des flux", () => {
    for (const a of res.annees) expect(Math.abs(a.totalActif - a.totalPassif)).toBeLessThanOrEqual(2);
    expect(res.annees[0].tresorerie).toBe(2_000_000);
    expect(res.controles.some((c) => c.niveau === "erreur")).toBe(false);
  });
  it("emprunt : différé puis annuités constantes, soldé à l'échéance", () => {
    const t = tableauEmprunt(h.financement.emprunts[0], 5);
    expect(t[4].crdFin).toBeGreaterThan(0);
    expect(Math.round(t[4].crdFin + t[2].remboursement + t[3].remboursement + t[4].remboursement)).toBe(5_000_000);
    expect(Math.round(t[5].crdFin)).toBe(0);
  });
  it("plan de financement de démarrage et indicateurs", () => {
    expect(res.planInitial.totalRessources).toBe(8_000_000);
    expect(res.planInitial.emplois.find((e) => e.libelle.startsWith("Imprévus"))?.montant).toBe(300_000);
    expect(res.indicateurs.triProjet).not.toBeNull();
    expect(res.indicateurs.dscrMin).not.toBeNull();
    expect(res.annees[1].seuilRentabilite).toBeGreaterThan(0);
  });
  it("TRI d'une série simple", () => {
    expect(tri([-100, 110])).toBeCloseTo(10, 1);
    expect(tri([100, 100])).toBeNull();
  });
  it("scénarios ordonnés et sensibilités", () => {
    const s = scenarios(h);
    expect(s[0].resultatCumule).toBeLessThan(s[1].resultatCumule);
    expect(s[2].resultatCumule).toBeGreaterThan(s[1].resultatCumule);
    expect(sensibilites(h)[0].cle).toBe("prix");
  });
  it("impôt minimum et report des déficits", () => {
    const g = boulangerie(); g.general.impotMinimumPctCA = 1; g.chargesFixes[0].montant = 20_000_000;
    const r = calculerBusinessPlan(g);
    expect(r.annees[1].impot).toBe(180_000);
  });
  it("charges sociales par le moteur de paie (Sénégal)", () => {
    const g = boulangerie(); g.general.pays = "SN"; g.general.chargesSelonPaie = true;
    const r = calculerBusinessPlan(g);
    expect(r.sourcesCharges[0]).toContain("moteur de paie SN");
    expect(r.annees[1].chargesSociales).toBeGreaterThan(0);
  });
});

describe("validation, export et rédaction", () => {
  it("schéma : hypothèses valides acceptées, invalides remplacées par des hypothèses vierges", () => {
    expect(hypothesesSchema.safeParse(boulangerie()).success).toBe(true);
    expect(lireHypotheses({ general: {} }, "SN").revenus).toEqual([]);
  });
  it("classeur Excel", () => {
    const h = boulangerie();
    const wb = XLSX.read(classeurBusinessPlan("Boulangerie", "Awa", h, calculerBusinessPlan(h)), { type: "buffer" });
    expect(wb.SheetNames).toEqual(["Synthèse", "Hypothèses", "Compte de résultat", "Plan de financement", "Bilan", "Emprunts", "Scénarios"]);
    const cr = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets["Compte de résultat"], { header: 1 });
    expect(cr.find((l) => l[0] === "Chiffre d'affaires")?.[2]).toBe(18_000_000);
  });
  it("prompt de rédaction : chiffres calculés, consigne de ne rien inventer", () => {
    const h = boulangerie();
    const { systeme, utilisateur } = promptRedaction({ titre: "Résumé", aide: "" }, { nom: "Boulangerie", secteur: null, pays: "BJ", description: null, redaction: {} }, h, calculerBusinessPlan(h));
    expect(systeme).toContain("N'invente aucun chiffre");
    expect(utilisateur).toContain("18 000 000".replace(/ /g, "\u202f"));
  });
});
