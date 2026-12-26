import { describe, expect, it } from "vitest";
import { calculerBusinessPlan, hypothesesVierges } from "@/lib/conseil/business-plan";
import { hypothesesSchema } from "@/lib/conseil/business-plan-schema";
import { contientTermeInterdit, lireRecherche, lireRelecture, lireSuggestions, promptHypotheses, promptRelecture, questionParDefaut, resumeProjet, termesInterdits } from "@/lib/conseil/business-plan-assistant";

describe("hypothèses préremplies", () => {
  it("prompt : pas de taux d'impôt ni d'intérêt, description transmise", () => {
    const { systeme, utilisateur } = promptHypotheses("Boulangerie à Thiès, 400 pains par jour", { nom: "Boulangerie", secteur: "Boulangerie", pays: "SN", anneeDebut: 2027 });
    expect(systeme).toContain("AUCUN taux d'impôt");
    expect(utilisateur).toContain("400 pains");
  });
  it("lecture : lignes marquées à valider, valeurs aberrantes corrigées ou écartées, compatibles avec le schéma", () => {
    const s = lireSuggestions(JSON.stringify({
      revenus: [{ libelle: "Pain", mode: "UNITES", quantite: "120000", prix: 150, coutVariablePct: 40, justification: "400 pains × 300 jours" }, { libelle: "", mode: "X", quantite: 1, prix: 1 }],
      chargesFixes: [{ libelle: "Loyer", nature: "AUTRE", montant: 1_800_000 }],
      personnel: [{ intitule: "Boulanger", effectifs: [2], salaireBrutMensuel: 90_000 }],
      investissements: [{ libelle: "Four", montant: 6_000_000, dureeAmortissement: 7 }],
      tauxIS: 30, emprunts: [{ montant: 1 }], questions: ["Combien de jours d'ouverture ?"],
    }));
    expect(s.revenus).toHaveLength(1);
    expect(s.revenus[0].note).toContain("400 pains × 300 jours");
    expect(s.revenus[0].quantite).toBe(120000);
    expect(s.chargesFixes[0].nature).toBe("EXTERNES");
    expect(s.personnel[0].moisPayes).toBe(12);
    expect(s.questions).toHaveLength(1);
    const h = { ...hypothesesVierges(2027), revenus: s.revenus, chargesFixes: s.chargesFixes, personnel: s.personnel, investissements: s.investissements };
    expect(hypothesesSchema.safeParse(h).success).toBe(true);
    expect(calculerBusinessPlan(h).annees[1].ca).toBe(18_000_000);
  });
  it("réponse illisible", () => { expect(() => lireSuggestions("pas du json")).toThrow(/illisible/); });
});

describe("relecture critique", () => {
  it("résumé et prompt : chiffres du modèle, lignes non validées signalées", () => {
    const h = hypothesesVierges(2027);
    h.revenus = [{ libelle: "Pain", mode: "UNITES", quantite: 1000, frequence: 1, prix: 100, taux: 100, croissanceVolume: [0], croissancePrix: 0, coutVariablePct: 30, note: "Estimation IA à valider" }];
    const r = resumeProjet({ nom: "B", secteur: null, pays: "SN", description: null }, h, calculerBusinessPlan(h));
    expect(r).toContain("pas encore validées");
    const { systeme } = promptRelecture(r, { resume: "Texte" });
    expect(systeme).toContain("analyste crédit");
  });
  it("lecture : points triés par gravité, valeurs inconnues ramenées", () => {
    const r = lireRelecture(JSON.stringify({ avis: "???", synthese: "Dossier fragile", points: [{ categorie: "OUBLI", gravite: "MINEURE", constat: "a" }, { categorie: "ZZ", gravite: "MAJEURE", constat: "b", suggestion: "c" }], questions: ["q"] }));
    expect(r.avis).toBe("RESERVES");
    expect(r.points.map((p) => p.constat)).toEqual(["b", "a"]);
    expect(r.points[0].categorie).toBe("REDACTION");
  });
});

describe("recherche de marché", () => {
  it("noms du dossier interdits dans la question, mots génériques ignorés", () => {
    const t = termesInterdits(["SARL Diallo & Fils", "Awa Ndiaye"]);
    expect(t).toContain("Diallo");
    expect(t).not.toContain("SARL");
    expect(contientTermeInterdit("Prix du pain chez Diallo à Thiès", t)).toBe("Diallo");
    expect(contientTermeInterdit("Prix du pain à Thiès", t)).toBeUndefined();
    expect(contientTermeInterdit("ndiaye", termesInterdits(["Awa NDIAYE"]))).toBe("NDIAYE");
  });
  it("question par défaut : secteur et pays seulement", () => {
    expect(questionParDefaut("boulangerie", "SN", "equipements")).toContain("boulangerie au Sénégal");
  });
  it("valeurs : bloc JSON séparé du texte, montants sans source écartés", () => {
    const r = lireRecherche("Le four coûte environ 5 M.\n```json\n{\"valeurs\":[{\"libelle\":\"Four\",\"montant\":5000000,\"unite\":\"unité\",\"type\":\"INVESTISSEMENT\",\"source\":\"https://exemple.sn/four\"},{\"libelle\":\"Pétrin\",\"montant\":900000,\"type\":\"INVESTISSEMENT\",\"source\":\"estimation\"}]}\n```");
    expect(r.texte).toBe("Le four coûte environ 5 M.");
    expect(r.valeurs).toHaveLength(1);
    expect(lireRecherche("Rien trouvé.").valeurs).toEqual([]);
  });
});
