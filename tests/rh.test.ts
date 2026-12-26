import { describe, expect, it } from "vitest";
import { controlerDemande, joursDecomptes, moisComplets, soldeConges } from "@/lib/rh/conges";
import { lireParametresRH, tauxCongesSuggere } from "@/lib/rh/parametres";
import { bareme, calculerPrimes, calculerRegle, calculerRepartition, definitionSchema, MODELES_PLANS, type Beneficiaire } from "@/lib/rh/remuneration";
import { lignesEcriturePaie } from "@/lib/rh/ecritures-paie";
import { coutHoraire } from "@/lib/rh/couts";
import { alertesContrat } from "@/lib/rh/alertes";

const P = lireParametresRH({ joursCongesParMois: 2, joursFeries: ["2026-04-04"] });
const ben = (userId: string, ind: Record<string, number>, extra: Partial<Beneficiaire> = {}): Beneficiaire => ({ userId, nom: userId, indicateurs: ind, presence: 1, enPeriodeEssai: false, ...extra });

describe("congés", () => {
  it("compte les jours ouvrables (lundi-samedi), hors fériés, avec demi-journées", () => {
    // du lundi 30 mars au dimanche 5 avril 2026 : 6 jours ouvrables moins le 4 avril férié = 5
    expect(joursDecomptes("2026-03-30", "2026-04-05", P)).toBe(5);
    expect(joursDecomptes("2026-03-30", "2026-03-31", P, true, false)).toBe(1.5);
    expect(joursDecomptes("2026-03-30", "2026-03-30", P, true, true)).toBe(0.5);
    expect(joursDecomptes("2026-04-05", "2026-03-30", P)).toBe(0);
  });
  it("calcule le solde : initial + acquis − pris validés", () => {
    expect(moisComplets(new Date("2026-01-15"), new Date("2026-04-14"))).toBe(2);
    const s = soldeConges({ ...P, debutCompteurConges: "2026-01-01" }, { soldeCongesInitial: 3, dateEmbauche: new Date("2025-06-01") }, [
      { userId: "u", type: "CP", debut: "2026-02-02", fin: "2026-02-04", jours: 3, statut: "VALIDEE" },
      { userId: "u", type: "MALADIE", debut: "2026-03-02", fin: "2026-03-03", jours: 2, statut: "VALIDEE" },
      { userId: "u", type: "CP", debut: "2026-05-04", fin: "2026-05-05", jours: 2, statut: "DEMANDEE" },
    ], new Date("2026-07-01"));
    expect(s).toMatchObject({ acquis: 15, pris: 3, enAttente: 2, solde: 12, tauxManquant: false });
  });
  it("signale le taux manquant (Côte d'Ivoire non renseignée)", () => {
    expect(tauxCongesSuggere("CI").taux).toBeNull();
    expect(tauxCongesSuggere("SN").taux).toBe(2);
    expect(soldeConges(lireParametresRH({}), { soldeCongesInitial: 0, dateEmbauche: null }, []).tauxManquant).toBe(true);
  });
  it("refuse les chevauchements et alerte sur période bloquée et solde", () => {
    const p = { ...P, periodesBloquees: [{ debut: "2026-04-20", fin: "2026-04-30", motif: "Clôtures fiscales" }] };
    const c = controlerDemande(p, { userId: "u", type: "CP", debut: "2026-04-27", fin: "2026-04-29", jours: 3, statut: "DEMANDEE" }, [{ id: "x", userId: "u", type: "CP", debut: "2026-04-29", fin: "2026-05-02", jours: 3, statut: "VALIDEE" }], 2);
    expect(c.erreurs[0]).toMatch(/autre demande/);
    expect(c.alertes.join(" ")).toMatch(/Clôtures fiscales/);
    expect(c.alertes.join(" ")).toMatch(/Solde insuffisant/);
  });
});

describe("règles de rémunération", () => {
  it("barème par tranches et barème global", () => {
    const paliers = [{ seuil: 0, valeur: 0 }, { seuil: 5_000_000, valeur: 2 }, { seuil: 15_000_000, valeur: 3 }];
    expect(bareme(20_000_000, paliers, "POURCENT", true)).toBe(10_000_000 * 0.02 + 5_000_000 * 0.03);
    expect(bareme(20_000_000, paliers, "POURCENT", false)).toBe(600_000);
    expect(bareme(4_000_000, paliers, "POURCENT", true)).toBe(0);
  });
  it("prime sur objectif : seuil de déclenchement et plafond d'atteinte", () => {
    const r = { id: "o", libelle: "Obj", indicateur: "HEURES_FACTURABLES", mode: "OBJECTIF" as const, objectif: 1000, montant: 500_000, declenchement: 80, plafondAtteinte: 120 };
    expect(calculerRegle(r, ben("a", { HEURES_FACTURABLES: 700 })).montant).toBe(0);
    expect(calculerRegle(r, ben("a", { HEURES_FACTURABLES: 900 })).montant).toBe(450_000);
    expect(calculerRegle(r, ben("a", { HEURES_FACTURABLES: 1500 })).montant).toBe(600_000);
    expect(calculerRegle({ ...r, objectifIndividuel: true }, ben("a", { HEURES_FACTURABLES: 500 }), 500).montant).toBe(500_000);
  });
  it("seuil, taux par unité, plafond de règle", () => {
    expect(calculerRegle({ id: "s", libelle: "S", indicateur: "NOUVEAUX_CLIENTS", mode: "SEUIL", seuil: 3, montant: 100_000 }, ben("a", { NOUVEAUX_CLIENTS: 3 })).montant).toBe(100_000);
    expect(calculerRegle({ id: "t", libelle: "T", indicateur: "HEURES_FACTURABLES", mode: "TAUX", coefficient: 1000, plafond: 800_000 }, ben("a", { HEURES_FACTURABLES: 1200 })).montant).toBe(800_000);
  });
  it("conditions globales, période d'essai, prorata de présence, arrondi", () => {
    const def = definitionSchema.parse({ regles: [{ id: "f", libelle: "Fixe", indicateur: "EGALITAIRE", mode: "FIXE", montant: 100_000 }], conditionsGlobales: [{ indicateur: "TAUX_CHARGEABILITE", operateur: ">=", valeur: 50 }], arrondi: 1000 });
    const r = calculerPrimes(def, [ben("ok", { TAUX_CHARGEABILITE: 70 }), ben("ko", { TAUX_CHARGEABILITE: 30 }), ben("essai", { TAUX_CHARGEABILITE: 90 }, { enPeriodeEssai: true }), ben("mi", { TAUX_CHARGEABILITE: 90 }, { presence: 0.5 })], { enveloppe: null, objectifs: {} });
    expect(r.resultats.map((x) => x.total)).toEqual([100_000, 0, 0, 50_000]);
    expect(r.resultats[1].notes[0]).toMatch(/Condition non remplie/);
  });
  it("enveloppe : plafonnement proportionnel puis parts d'enveloppe", () => {
    const def = definitionSchema.parse({ enveloppe: { mode: "FIXE", montant: 1_000_000, plafonnerLesPrimes: true }, regles: [{ id: "f", libelle: "Fixe", indicateur: "EGALITAIRE", mode: "FIXE", montant: 300_000 }, { id: "p", libelle: "Part", indicateur: "HEURES_FACTURABLES", mode: "PART_ENVELOPPE", partEnveloppe: 100 }], prorataPresence: false });
    const r = calculerPrimes(def, [ben("a", { HEURES_FACTURABLES: 300 }), ben("b", { HEURES_FACTURABLES: 100 })], { enveloppe: 1_000_000, objectifs: {} });
    expect(r.resultats.map((x) => x.total)).toEqual([300_000 + 300_000, 300_000 + 100_000]);
    expect(r.total).toBe(1_000_000);
    const trop = calculerPrimes({ ...def, regles: [def.regles[0]] }, [ben("a", {}), ben("b", {}), ben("c", {}), ben("d", {})], { enveloppe: 1_000_000, objectifs: {} });
    expect(trop.total).toBe(1_000_000);
    expect(trop.avertissements[0]).toMatch(/réduites/);
  });
  it("plafond en % du salaire", () => {
    const def = definitionSchema.parse({ regles: [{ id: "f", libelle: "Fixe", indicateur: "EGALITAIRE", mode: "FIXE", montant: 900_000 }], plafondPctSalaire: 50 });
    expect(calculerPrimes(def, [ben("a", { SALAIRE_BRUT_PERIODE: 1_000_000 })], { enveloppe: null, objectifs: {} }).total).toBe(500_000);
  });
  it("les modèles fournis sont valides", () => {
    for (const m of MODELES_PLANS) expect(definitionSchema.safeParse(m.definition).success).toBe(true);
  });
});

describe("répartition entre associés", () => {
  const a = [ben("A", { PARTS_ASSOCIE: 60, HONORAIRES_ENCAISSES: 30_000_000 }, { prelevements: 12_000_000 }), ben("B", { PARTS_ASSOCIE: 40, HONORAIRES_ENCAISSES: 10_000_000 }, { prelevements: 6_000_000 })];
  it("clés pondérées, prélèvements déduits", () => {
    const def = definitionSchema.parse({ repartition: { cles: [{ indicateur: "PARTS_ASSOCIE", poids: 50 }, { indicateur: "HONORAIRES_ENCAISSES", poids: 50 }] } });
    const r = calculerRepartition(def, a, { enveloppe: null, objectifs: {}, resultatDistribuable: 40_000_000 });
    // A : 60 % de 20 M + 75 % de 20 M = 27 M ; B : 13 M
    expect(r.resultats.map((x) => x.total)).toEqual([27_000_000, 13_000_000]);
    expect(r.resultats.map((x) => x.solde)).toEqual([15_000_000, 7_000_000]);
  });
  it("minimum garanti financé par les autres", () => {
    const def = definitionSchema.parse({ repartition: { cles: [{ indicateur: "PARTS_ASSOCIE", poids: 100 }], minimumGaranti: { B: 20_000_000 }, deduirePrelevements: false } });
    const r = calculerRepartition(def, a, { enveloppe: null, objectifs: {}, resultatDistribuable: 40_000_000 });
    expect(r.resultats.map((x) => x.total)).toEqual([20_000_000, 20_000_000]);
  });
  it("sans clé : égalitaire", () => {
    const r = calculerRepartition(definitionSchema.parse({}), a, { enveloppe: null, objectifs: {}, resultatDistribuable: 10_000_000 });
    expect(r.resultats.map((x) => x.total)).toEqual([5_000_000, 5_000_000]);
  });
});

describe("paie, coûts, alertes", () => {
  it("écriture de paie équilibrée", () => {
    const { lignes, totaux } = lignesEcriturePaie([{ grossSalary: 1_000_000, netSalary: 800_000, taxes: 120_000, employeeSocials: 80_000, employerSocials: 150_000 }], lireParametresRH({}).comptesPaie, "Mars 2026");
    expect(lignes.reduce((s, l) => s + l.debit - l.credit, 0)).toBe(0);
    expect(totaux.net).toBe(800_000);
    expect(lignes.find((l) => l.compte === "431")?.credit).toBe(230_000);
  });
  it("coût horaire réel annualisé", () => {
    expect(coutHoraire([{ grossSalary: 400_000, employerSocials: 80_000 }], 1600)).toEqual({ coutAnnuel: 5_760_000, coutHoraire: 3600, mois: 1 });
    expect(coutHoraire([], 1600)).toBeNull();
  });
  it("alerte de fin de CDD et de période d'essai", () => {
    const now = new Date("2026-03-01");
    const a = alertesContrat({ typeContrat: "CDD", dateEmbauche: new Date("2025-09-01"), dateFinContrat: new Date("2026-03-10"), finPeriodeEssai: null, dateSortie: null }, now);
    expect(a[0]).toMatchObject({ niveau: "urgent" });
    expect(alertesContrat({ typeContrat: "CDI", dateEmbauche: new Date("2026-02-01"), dateFinContrat: null, finPeriodeEssai: new Date("2026-03-25"), dateSortie: null }, now)[0].message).toMatch(/essai/);
  });
});

describe("écriture de paie avec retenues", () => {
  it("crédite avances et oppositions et reste équilibrée", () => {
    const { lignes, totaux } = lignesEcriturePaie([{ grossSalary: 1_000_000, netSalary: 800_000, taxes: 120_000, employeeSocials: 80_000, employerSocials: 150_000, retenues: [{ source: "AVANCE", montant: 50_000 }, { source: "RETENUE", type: "SAISIE", montant: 30_000 }] }], lireParametresRH({}).comptesPaie, "Mars 2026");
    expect(lignes.reduce((s, l) => s + l.debit - l.credit, 0)).toBe(0);
    expect(totaux.net).toBe(720_000);
    expect(lignes.find((l) => l.compte === "421")?.credit).toBe(50_000);
    expect(lignes.find((l) => l.compte === "423")?.credit).toBe(30_000);
  });
});
