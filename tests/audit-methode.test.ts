import { describe, expect, it } from "vitest";
import { agregats, bloquantsSignature, calculerSeuils, cycleDuCompte, feuillesMaitresses, proceduresProposees, risqueCombine, suiviBudget, syntheseAnomalies, type Anomalie } from "@/lib/audit/methode";
import { controlesModeles, etatProcessus, lettreFaiblesses } from "@/lib/audit/controle-interne";
import { trameRapport, proceduresModeles } from "@/lib/audit/missions-assurance";
import { executionBudget, lireDepenses } from "@/lib/audit/bailleurs";
import { planPluriannuel } from "@/lib/audit/audit-interne";

const soldes = [{ compte: "701000", solde: -10_000_000 }, { compte: "601000", solde: 6_000_000 }, { compte: "661000", solde: 2_000_000 }, { compte: "411000", solde: 3_000_000 }, { compte: "521000", solde: 1_500_000 }, { compte: "101000", solde: -1_000_000 }, { compte: "891000", solde: 500_000 }];

describe("méthode d'audit", () => {
  it("cycles SYSCOHADA", () => {
    expect(cycleDuCompte("411100")).toBe("CLIENTS");
    expect(cycleDuCompte("661000")).toBe("PERSONNEL");
    expect(cycleDuCompte("891000")).toBe("FISCAL");
    expect(cycleDuCompte("281000")).toBe("IMMOBILISATIONS");
  });
  it("agrégats et seuils", () => {
    const a = agregats(soldes);
    expect(a.CHIFFRE_AFFAIRES).toBe(10_000_000);
    expect(a.RESULTAT).toBe(2_000_000);
    expect(a.CAPITAUX_PROPRES).toBe(3_000_000);
    const s = calculerSeuils({ base: "RESULTAT", montantBase: 2_000_000, pourcentage: 5, pctPlanification: 75, pctInsignifiant: 5, justification: "Entité bénéficiaire stable." });
    expect(s).toMatchObject({ global: 100_000, planification: 75_000, insignifiant: 5_000 });
    expect(s.alertes).toHaveLength(0);
    expect(calculerSeuils({ base: "RESULTAT", montantBase: 2_000_000, pourcentage: 15, pctPlanification: 95, pctInsignifiant: 5, justification: "" }).alertes.length).toBe(3);
  });
  it("risques et programme", () => {
    expect(risqueCombine({ risqueInherent: "ELEVE", risqueControle: "ELEVE", risqueImportant: false })).toBe("ELEVE");
    expect(risqueCombine({ risqueInherent: "FAIBLE", risqueControle: "MOYEN", risqueImportant: false })).toBe("FAIBLE");
    expect(risqueCombine({ risqueInherent: "FAIBLE", risqueControle: "FAIBLE", risqueImportant: true })).toBe("ELEVE");
    const p = proceduresProposees({ cycle: "CLIENTS", risqueInherent: "ELEVE", risqueControle: "MOYEN", assertions: ["EXISTENCE"], risqueImportant: false, commentaire: "" });
    expect(p.some((x) => /Circulariser/.test(x.description))).toBe(true);
    expect(p.some((x) => /analytique de substance/.test(x.description))).toBe(true);
  });
  it("anomalies et feuilles maîtresses", () => {
    const anomalies: Anomalie[] = [
      { id: "a", cycle: "VENTES", libelle: "Coupure", montant: -80_000, type: "FACTUELLE", corrigee: false, ajustement: [{ compte: "701000", debit: 80_000, credit: 0 }, { compte: "411000", debit: 0, credit: 80_000 }] },
      { id: "b", cycle: "ACHATS", libelle: "Petit écart", montant: 1_000, type: "FACTUELLE", corrigee: false, ajustement: [] },
    ];
    const s = syntheseAnomalies(anomalies, { global: 100_000, planification: 75_000, insignifiant: 5_000 });
    expect(s.retenues).toBe(1);
    expect(s.cumul).toBe(-80_000);
    expect(s.appreciation).toMatch(/approchent/);
    const f = feuillesMaitresses({ n: soldes, n1: [{ compte: "411000", solde: 1_000_000 }], anomalies, seuilPlanification: 75_000 });
    const clients = f.find((x) => x.cycle === "CLIENTS")!;
    expect(clients.total.nAjuste).toBe(2_920_000);
    expect(clients.variationAExpliquer).toContain("411000");
  });
  it("signatures et budget", () => {
    const base = { seuilsFixes: true, risquesEvalues: true, conclusion: true, commentairesOuverts: 0, sectionsNonRevues: 0, echantillonsNonRevus: 0, userId: "u1", role: "EXPERT" };
    expect(bloquantsSignature({ ...base, signatures: [], niveau: "REVUE" })).toContain("Le dossier doit d'abord être signé par le préparateur.");
    expect(bloquantsSignature({ ...base, signatures: [{ niveau: "PREPARATION", parId: "u1", parNom: "A", le: "" }], niveau: "REVUE" })).toContain("Le préparateur ne peut pas revoir son propre dossier.");
    expect(bloquantsSignature({ ...base, commentairesOuverts: 2, signatures: [{ niveau: "PREPARATION", parId: "u2", parNom: "A", le: "" }, { niveau: "REVUE", parId: "u1", parNom: "B", le: "" }], niveau: "SIGNATURE" })).toEqual(["2 note(s) de revue encore ouverte(s)."]);
    const b = suiviBudget({ PLANIFICATION: { ASSOCIE: 5, COLLABORATEUR: 20 }, FINAL: { COLLABORATEUR: 15 } }, { COLLABORATEUR: 34 });
    expect(b.prevu).toBe(40);
    expect(b.consommation).toBe(85);
    expect(b.alerte).toMatch(/80 %/);
  });
});

describe("contrôle interne, assurance, bailleurs, audit interne", () => {
  it("faiblesses issues des contrôles défaillants et lettre ISA 265", () => {
    const c = controlesModeles("SI");
    expect(c.length).toBeGreaterThan(5);
    c[0].test = { taille: 25, deviations: 3, conclusion: "NON_FIABLE", commentaire: "" };
    const e = etatProcessus(c, []);
    expect(e.defaillants).toBe(1);
    expect(e.suggestions).toHaveLength(1);
    expect(e.risqueControle).toBe("ELEVE");
    const l = lettreFaiblesses({ cabinet: "Cabinet X", client: "Client Y", exercice: 2026, faiblesses: [{ ...e.suggestions[0], gravite: "SIGNIFICATIVE", processus: "SI" }], date: new Date("2027-03-01") });
    expect(l).toMatch(/Faiblesses importantes/);
    expect(l).not.toMatch(/Autres faiblesses/);
  });
  it("trame de procédures convenues sans opinion", () => {
    const t = trameRapport({ type: "PROCEDURES_CONVENUES", cabinet: "C", client: "ONG", objet: "l'état des dépenses", destinataire: "Bailleur", debut: "2026-01-01", fin: "2026-12-31", procedures: proceduresModeles("PROCEDURES_CONVENUES"), conclusion: "", date: new Date() });
    expect(t).toMatch(/aucune opinion/);
    expect(t).toMatch(/ISRS 4400/);
  });
  it("exécution du budget du bailleur", () => {
    const d = lireDepenses("date;pièce;ligne;libellé;fournisseur;montant\n2026-02-01;F1;1;Ordinateurs;X;600000\n2027-02-01;F2;1;Hors période;Y;100000");
    expect(d).toHaveLength(2);
    d[0].statut = "ELIGIBLE"; d[1].statut = "INELIGIBLE";
    const e = executionBudget({ lignes: [{ code: "1", libelle: "Équipement", budget: 500_000 }], depenses: d, debut: new Date("2026-01-01"), fin: new Date("2026-12-31") });
    expect(e.totaux).toMatchObject({ eligibles: 600_000, ineligibles: 100_000 });
    expect(e.alertes.some((a) => /dépassée/.test(a))).toBe(true);
    expect(e.horsPeriode).toHaveLength(1);
  });
  it("plan d'audit interne pluriannuel", () => {
    const p = planPluriannuel([{ id: "1", processus: "Achats", impact: 5, probabilite: 4, dernierAudit: null, commentaire: "" }, { id: "2", processus: "Stocks", impact: 2, probabilite: 2, dernierAudit: 2026, commentaire: "" }], 2027);
    expect(p.entites[0].annees).toEqual([2027, 2028, 2029]);
    expect(p.entites[1].annees).toEqual([2029]);
  });
});
