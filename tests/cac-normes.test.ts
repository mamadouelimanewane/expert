import { describe, expect, it } from "vitest";
import { evaluerDossier, evaluerSection, indicateursContinuite, massesDepuisSoldes, normesRevisees, plusMois, postesAnalytiques, SECTIONS, texteLettreAffirmation, texteLettreRecommandations } from "@/lib/cac/dossier-config";
import { COMPOSANTES, evaluerSystemeQualite, type EtatQualite } from "@/lib/cac/qualite";
import { declarationComplete, menacesIndependance, QUESTIONS_INDEPENDANCE } from "@/lib/cac/independance";
import { calendrierExercice, ETAPES_ALERTE, etatAlerte, orientationRevelation, regimeDeForme } from "@/lib/cac/obligations-legales";

const textes = (c: { texte: string }[]) => c.map((x) => x.texte).join(" | ");

describe("dossier annuel du commissaire aux comptes", () => {
  it("chaque section a une clé unique et une norme", () => {
    expect(new Set(SECTIONS.map((s) => s.cle)).size).toBe(SECTIONS.length);
    expect(SECTIONS.every((s) => s.norme && s.titre)).toBe(true);
  });
  it("ISA 570 : période de la direction trop courte = bloquant", () => {
    const c = evaluerSection("CONTINUITE", { champs: { dateApprobation: "2027-06-30", finPeriodeDirection: "2027-12-31" } });
    expect(c.some((x) => x.gravite === "BLOQUANT" && /12 mois/.test(x.texte))).toBe(true);
    const ok = evaluerSection("CONTINUITE", { champs: { dateApprobation: "2027-06-30", finPeriodeDirection: "2028-06-30", conclusion: "PAS_D_INCERTITUDE" } });
    expect(ok.some((x) => x.gravite === "BLOQUANT")).toBe(false);
  });
  it("ISA 570 : conclusions et incidence sur le rapport", () => {
    expect(textes(evaluerSection("CONTINUITE", { champs: { conclusion: "INCERTITUDE_MENTIONNEE" } }))).toMatch(/Incertitude significative liée à la continuité/);
    expect(evaluerSection("CONTINUITE", { champs: { conclusion: "PRINCIPE_INAPPROPRIE" } }).some((x) => x.gravite === "BLOQUANT")).toBe(true);
  });
  it("ISA 240 : réfutation non justifiée et fraude non communiquée", () => {
    const c = evaluerSection("FRAUDE", { champs: { risqueProduits: "REFUTE" }, secondaires: { suspectees: [{ description: "Caisse détournée" }] } });
    expect(textes(c)).toMatch(/réfutation/);
    expect(textes(c)).toMatch(/non communiquée/);
  });
  it("ISA 315/330 : risque important sans réponse", () => {
    const c = evaluerSection("RISQUES", { lignes: [{ cycle: "Ventes et clients", risque: "Chiffre d'affaires fictif", inherent: "ELEVE", important: "OUI" }] });
    expect(c.some((x) => x.gravite === "BLOQUANT")).toBe(true);
  });
  it("ISA 520 : écart sans explication", () => {
    const c = evaluerSection("ANALYTIQUES", { champs: { seuilPct: "10" }, lignes: [{ poste: "Chiffre d'affaires", n: "130", n1: "100", explication: "" }, { poste: "Stocks", n: "105", n1: "100" }] });
    expect(c).toHaveLength(1);
    expect(c[0].texte).toMatch(/30 %/);
  });
  it("ISQM 2 : revue requise non terminée", () => {
    expect(evaluerSection("REVUE_QUALITE", { champs: { requise: "COTEE" } }).filter((x) => x.gravite === "BLOQUANT").length).toBe(2);
  });
  it("contrôles croisés : lettre d'affirmation postérieure au rapport", () => {
    const e = evaluerDossier({ EVENEMENTS: { champs: { dateRapport: "2027-04-10" } }, AFFIRMATION: { champs: { dateLettre: "2027-04-12" } } });
    expect(textes(e.croises)).toMatch(/après le rapport/);
    expect(e.pretPourRapport).toBe(false);
  });
  it("normes révisées pour les exercices ouverts au 15 décembre 2026", () => {
    expect(normesRevisees(new Date("2027-01-01"))).toBe(true);
    expect(normesRevisees(new Date("2026-01-01"))).toBe(false);
  });
  it("plusMois borne à la fin du mois", () => {
    expect(plusMois(new Date("2027-08-31T00:00:00Z"), 6).toISOString().slice(0, 10)).toBe("2028-02-29");
  });
  it("masses et indicateurs depuis la balance", () => {
    const m = massesDepuisSoldes([{ compte: "101000", solde: -10_000_000 }, { compte: "121000", solde: 3_000_000 }, { compte: "701000", solde: -20_000_000 }, { compte: "601000", solde: 25_000_000 }, { compte: "521000", solde: -1_000_000 }]);
    expect(m.capital).toBe(10_000_000);
    expect(m.resultat).toBe(-5_000_000);
    expect(m.capitauxPropres).toBe(2_000_000);
    const ind = indicateursContinuite(m);
    expect(ind.map((i) => i.indicateur)).toEqual(expect.arrayContaining(["Capitaux propres inférieurs à la moitié du capital social", "Perte de l'exercice", "Trésorerie nette négative"]));
  });
  it("postes analytiques", () => {
    const p = postesAnalytiques([{ compte: "701", solde: -120 }], [{ compte: "701", solde: -100 }]);
    expect(p).toEqual([{ poste: "Chiffre d'affaires", n: "120", n1: "100", explication: "" }]);
  });
  it("lettres générées", () => {
    expect(texteLettreAffirmation({ entite: "X", cabinet: "C", exercice: 2027, declarations: ["A"], signataires: "M. Y", date: "01/04/2028" })).toMatch(/– A\./);
    const r = texteLettreRecommandations({ entite: "X", cabinet: "C", exercice: 2027, lignes: [{ constat: "Pas de rapprochement", gravite: "SIGNIFICATIVE" }, { constat: "Caisse", gravite: "AUTRE" }] });
    expect(r.indexOf("Faiblesses significatives")).toBeLessThan(r.indexOf("Autres faiblesses"));
  });
});

describe("gestion de la qualité (ISQM 1)", () => {
  const vide: EtatQualite = { composantes: {}, surveillance: [], deficiences: [], evaluation: {} };
  it("huit composantes", () => expect(COMPOSANTES).toHaveLength(8));
  it("signale l'absence de responsable et d'inspection", () => {
    const t = textes(evaluerSystemeQualite(vide, new Date()).constats);
    expect(t).toMatch(/responsabilité ultime/);
    expect(t).toMatch(/inspection/);
  });
  it("conclusion incompatible avec une déficience grave", () => {
    const e = evaluerSystemeQualite({ ...vide, deficiences: [{ id: "1", composante: "REALISATION", constat: "Rapports signés sans revue", causeRacine: "Pointe", gravite: "GRAVE", mesure: "Revue obligatoire", echeance: "", statut: "OUVERTE" }], evaluation: { conclusion: "ASSURANCE_RAISONNABLE" } }, new Date());
    expect(textes(e.constats)).toMatch(/incompatible/);
  });
});

describe("indépendance", () => {
  it("déclaration complète seulement si chaque oui est précisé", () => {
    const r = Object.fromEntries(QUESTIONS_INDEPENDANCE.map((q) => [q.cle, { reponse: "NON" as const }]));
    expect(declarationComplete(r)).toBe(true);
    expect(declarationComplete({ ...r, PRET: { reponse: "OUI" } })).toBe(false);
  });
  it("détecte tenue comptable, dépendance et ancienneté", () => {
    const m = menacesIndependance({
      mandats: [{ id: "m", clientId: "c", client: "Client", premierExercice: 2018, associeSignataire: "A. Diop", honorairesAnnuels: 1, statut: "ACTIF" }],
      missions: [{ clientId: "c", type: "TENUE_COMPTABLE", status: "IN_PROGRESS" }],
      honorairesParClient: { c: 20 }, honorairesTotal: 100, exerciceCourant: 2026,
    });
    expect(m.map((x) => x.type).sort()).toEqual(["ANCIENNETE", "HONORAIRES", "SERVICES"]);
    expect(m.find((x) => x.type === "SERVICES")?.gravite).toBe("BLOQUANT");
  });
});

describe("obligations légales OHADA", () => {
  it("régime d'alerte selon la forme", () => {
    expect(regimeDeForme("SA")).toBe("SA");
    expect(regimeDeForme("SAS")).toBe("SA");
    expect(regimeDeForme("SARL")).toBe("AUTRE");
  });
  it("échéance de 15 jours après la demande (sociétés autres que SA)", () => {
    const e = etatAlerte("AUTRE", [{ cle: "DEMANDE", faiteLe: "2027-01-01" }], new Date("2027-01-20"));
    expect(e.suivante?.cle).toBe("REPONSE");
    expect(e.echeance).toBe("2027-01-16");
    expect(e.enRetard).toBe(true);
    expect(ETAPES_ALERTE.SA.length).toBeGreaterThan(3);
  });
  it("orientation de la révélation", () => {
    expect(orientationRevelation({ MISSION: "OUI", DELICTUEUX: "OUI" }).orientation).toBe("REVELER");
    expect(orientationRevelation({ MISSION: "NON" }).orientation).toBe("HORS_CHAMP");
    expect(orientationRevelation({ MISSION: "OUI", DELICTUEUX: "NON" }).orientation).toBe("NE_PAS_REVELER");
  });
  it("calendrier : 45 et 15 jours avant l'AGO, six mois après la clôture", () => {
    const c = Object.fromEntries(calendrierExercice(new Date("2026-12-31T00:00:00Z")).map((x) => [x.cle, x.date]));
    expect(c.AGO).toBe("2027-06-30");
    expect(c.RAPPORTS).toBe("2027-06-15");
    expect(c.ETATS_AU_CAC).toBe("2027-05-16");
  });
});
