import { describe, expect, it } from "vitest";
import { evaluerGouvernance, syntheseRecommandations, FICHE_VIDE, regimeComptable, enRetard } from "@/lib/public/gouvernance";
import { execution, controleEtape, appliquerEtape, phase, executionCsv, type Operation } from "@/lib/public/budget";
import { ficheStock, controleMouvement, inventaire } from "@/lib/public/matieres";

describe("Secteur public — gouvernance (loi 2022-08)", () => {
  it("note la conformité et signale l'inactivité des organes", () => {
    const fiche = { ...FICHE_VIDE, statutsConformes: true, organeDeliberant: true, comiteAudit: true, commissaireAuxComptes: "Cabinet X" };
    const r = evaluerGouvernance(fiche, "SOCIETE_NATIONALE", [{ organe: "CONSEIL", date: "2027-03-01", pvSigne: false }], 2027);
    expect(r.points.length).toBe(11);
    expect(r.score).toBe(Math.round((4 / 11) * 100));
    expect(r.alertes.some((a) => a.includes("comité d'audit"))).toBe(true);
    expect(r.alertes.some((a) => a.includes("procès-verbal"))).toBe(true);
    expect(r.reunions.conseil).toBe(1);
    expect(regimeComptable("AGENCE")).toBe("PUBLIC");
    expect(regimeComptable("SPPM")).toBe("SYSCOHADA");
  });
  it("suit les recommandations des organes de contrôle", () => {
    const now = new Date("2027-06-01");
    const recos = [
      { source: "CAC", statut: "OUVERTE", echeance: "2027-01-01" },
      { source: "CAC", statut: "MISE_EN_OEUVRE", echeance: null },
      { source: "COUR_DES_COMPTES", statut: "EN_COURS", echeance: "2027-12-31" },
      { source: "IGE", statut: "ABANDONNEE" },
    ];
    const s = syntheseRecommandations(recos, now);
    expect(s).toMatchObject({ total: 4, ouvertes: 2, enRetard: 1, tauxMiseEnOeuvre: 33 });
    expect(s.parSource.find((p) => p.source === "CAC")).toMatchObject({ total: 2, enRetard: 1 });
    expect(enRetard(recos[2], now)).toBe(false);
  });
});

describe("Secteur public — exécution budgétaire", () => {
  const lignes = [
    { id: "L1", nature: "DEPENSE", code: "62", libelle: "Services extérieurs", creditInitial: 1000, modifications: 200 },
    { id: "R1", nature: "RECETTE", code: "71", libelle: "Subvention de l'État", creditInitial: 5000, modifications: 0 },
  ];
  const op = (o: Partial<Operation>): Operation => ({ ligneId: "L1", nature: "DEPENSE", engage: 0, liquide: 0, ordonnance: 0, paye: 0, visaComptable: false, ...o });

  it("respecte la chaîne engagement → liquidation → mandat → visa → paiement", () => {
    let o = op({});
    expect(controleEtape(o, "ENGAGER", 1500, 1200)).toMatch(/Crédits insuffisants/);
    expect(controleEtape(o, "ENGAGER", 800, 1200)).toBeNull();
    o = { ...o, ...appliquerEtape(o, "ENGAGER", 800) };
    expect(controleEtape(o, "LIQUIDER", 900, 0)).toMatch(/engagé/);
    o = { ...o, ...appliquerEtape(o, "LIQUIDER", 800) };
    o = { ...o, ...appliquerEtape(o, "ORDONNANCER", 800) };
    expect(controleEtape(o, "PAYER", 800, 0)).toMatch(/viser/);
    expect(controleEtape(o, "REJETER", 0, 0)).toMatch(/motif/);
    o = { ...o, ...appliquerEtape(o, "VISER", 0) } as Operation;
    expect(controleEtape(o, "REJETER", 0, 0, "pièce manquante")).toMatch(/visé/);
    expect(controleEtape(o, "PAYER", 900, 0)).toMatch(/dépasse/);
    o = { ...o, ...appliquerEtape(o, "PAYER", 800) };
    expect(phase(o)).toBe("Payé");
  });
  it("traite les recettes par titre, prise en charge et recouvrement", () => {
    let r = op({ ligneId: "R1", nature: "RECETTE" });
    expect(controleEtape(r, "ENGAGER", 10, 0)).toMatch(/titre/);
    r = { ...r, ...appliquerEtape(r, "ORDONNANCER", 3000) };
    expect(controleEtape(r, "PAYER", 100, 0)).toMatch(/pris en charge/);
    r = { ...r, ...appliquerEtape(r, "VISER", 0) } as Operation;
    r = { ...r, ...appliquerEtape(r, "PAYER", 2000) };
    expect(phase(r)).toBe("Recouvré en partie");
    const ex = execution(lignes, [r, op({ engage: 800, liquide: 800, ordonnance: 800, paye: 800, visaComptable: true })]);
    expect(ex.depenses).toMatchObject({ ouverts: 1200, engage: 800, disponible: 400 });
    expect(ex.recettes).toMatchObject({ ouverts: 5000, ordonnance: 3000, paye: 2000, resteAPayer: 1000 });
    expect(ex.soldeExecution).toBe(1200);
    expect(ex.lignes.find((l) => l.id === "R1")?.tauxRecouvrement).toBe(66.7);
    expect(executionCsv(ex).split("\n")).toHaveLength(3);
  });
});

describe("Secteur public — comptabilité des matières", () => {
  const m = (date: string, sens: string, quantite: number, valeurUnitaire = 0) => ({ articleId: "A", date, sens, quantite, valeurUnitaire });
  it("valorise au coût moyen pondéré et refuse les sorties sans stock", () => {
    const mv = [m("2027-01-02", "ENTREE", 10, 100), m("2027-02-01", "ENTREE", 10, 200), m("2027-03-01", "SORTIE", 5)];
    const f = ficheStock(mv);
    expect(f).toMatchObject({ quantite: 15, valeur: 2250, cmup: 150 });
    expect(f.lignes[2].valeurSortie).toBe(750);
    expect(controleMouvement(mv, m("2027-01-15", "SORTIE", 12))).toMatch(/stock disponible 10/);
    expect(controleMouvement([...mv, m("2027-03-10", "SORTIE", 15)], m("2027-02-15", "SORTIE", 8))).toMatch(/négatif plus tard/);
    expect(controleMouvement(mv, m("2027-04-01", "SORTIE", 15))).toBeNull();
    const inv = inventaire([{ id: "A", code: "A1", designation: "Ramettes" }], mv, { A: 14 });
    expect(inv.lignes[0]).toMatchObject({ theorique: 15, ecart: -1, valeurEcart: -150 });
    expect(inv.ecarts).toBe(1);
  });
});

import { compteAdministratif, compteDeGestion, concordance } from "@/lib/public/budget";
describe("Secteur public — comptes de fin d'exercice", () => {
  const lignes = [
    { id: "L1", nature: "DEPENSE", code: "62", libelle: "Services extérieurs", creditInitial: 1000, modifications: 0 },
    { id: "R1", nature: "RECETTE", code: "71", libelle: "Subvention", creditInitial: 2000, modifications: 0 },
  ];
  const ops = [
    { ligneId: "L1", nature: "DEPENSE", engage: 700, liquide: 700, ordonnance: 500, paye: 300, visaComptable: true },
    { ligneId: "L1", nature: "DEPENSE", engage: 200, liquide: 200, ordonnance: 200, paye: 0, visaComptable: false },
    { ligneId: "R1", nature: "RECETTE", engage: 1500, liquide: 1500, ordonnance: 1500, paye: 1200, visaComptable: true },
    { ligneId: "L1", nature: "DEPENSE", engage: 50, liquide: 50, ordonnance: 0, paye: 0, visaComptable: false, motifRejet: "pièce manquante" },
  ];
  it("établit compte administratif, compte de gestion et leur concordance", () => {
    const ca = compteAdministratif(lignes, ops);
    expect(ca.depenses[0]).toMatchObject({ previsions: 1000, engagements: 950, mandats: 700, resteAMandater: 250, creditsNonEngages: 50, taux: 70 });
    expect(ca.recettes[0]).toMatchObject({ previsions: 2000, titres: 1500, ecart: -500 });
    expect(ca.resultatBudgetaire).toBe(800);
    const cg = compteDeGestion(lignes, ops, 100);
    expect(cg.depenses[0]).toMatchObject({ prisEnCharge: 500, regle: 300, reste: 200 });
    expect(cg.tresorerie).toEqual({ debut: 100, encaissements: 1200, decaissements: 300, fin: 1000 });
    expect(cg.rejets).toBe(1);
    const c = concordance(ca, cg);
    expect(c.concordant).toBe(false);
    expect(c.ecarts).toHaveLength(1);
    expect(c.ecarts[0]).toMatchObject({ code: "62", ordonnateur: 700, comptable: 500, ecart: 200 });
  });
});
