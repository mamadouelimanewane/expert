import { describe, expect, it } from "vitest";
import { agregatsBilan, alertesJuridiques, benford, cadrages, familleForme, impactAjustement, syntheseAjustements, testsEcritures } from "@/lib/compta/synthese-revision";

const L = (compte: string, debit: number, credit: number) => ({ compte, debit, credit });

describe("alertes juridiques", () => {
  it("détecte des capitaux propres sous la moitié du capital pour une SARL", () => {
    // Capital 10 M, report débiteur 3 M, perte de l'exercice 3 M → capitaux propres 4 M < 5 M.
    const lignes = [L("101000", 0, 10_000_000), L("129000", 3_000_000, 0), L("601000", 5_000_000, 0), L("701000", 0, 2_000_000), L("521000", 4_000_000, 0)];
    const ag = agregatsBilan(lignes);
    expect(ag.capitauxPropres).toBe(4_000_000);
    expect(ag.resultat).toBe(-3_000_000);
    const a = alertesJuridiques({ ...ag, forme: "SARL", resultatsAnterieurs: [-1_000_000] });
    const codes = a.map((x) => x.code);
    expect(codes).toContain("CP_MOITIE_CAPITAL");
    expect(codes).toContain("PERTES_SUCCESSIVES");
    expect(a.find((x) => x.code === "CP_MOITIE_CAPITAL")!.niveau).toBe("CRITIQUE");
  });
  it("ne s'applique pas à un GIE et signale la forme manquante", () => {
    const ag = { capitalSocial: 1000, capitauxPropres: 100, resultat: -900, reserveLegale: 0, fondsRoulement: 0, tresorerieNette: 0, caf: 0 };
    expect(alertesJuridiques({ ...ag, forme: "GIE", resultatsAnterieurs: [] }).map((x) => x.code)).not.toContain("CP_MOITIE_CAPITAL");
    expect(alertesJuridiques({ ...ag, forme: null, resultatsAnterieurs: [] }).map((x) => x.code)).toContain("CP_MOITIE_FORME");
  });
  it("normalise la forme sociale", () => {
    expect(familleForme("Société Anonyme")).toBe("SA");
    expect(familleForme("SAS")).toBe("SA");
    expect(familleForme("SUARL")).toBe("SARL");
    expect(familleForme("Association")).toBe("AUTRE");
  });
  it("rappelle la réserve légale quand le plafond n'est pas atteint", () => {
    const a = alertesJuridiques({ capitalSocial: 10_000_000, capitauxPropres: 15_000_000, resultat: 3_000_000, reserveLegale: 500_000, fondsRoulement: 1, tresorerieNette: 1, caf: 1, forme: "SA", resultatsAnterieurs: [] });
    expect(a.map((x) => x.code)).toEqual(["RESERVE_LEGALE"]);
  });
});

describe("cadrages", () => {
  it("signale un taux de charges sociales qui chute par rapport à N-1", () => {
    const n = [L("661100", 10_000_000, 0), L("664100", 1_500_000, 0)];
    const n1 = [L("661100", 9_000_000, 0), L("664100", 2_160_000, 0)];
    const c = cadrages(n, n1, { seuil: 500_000 }).find((x) => x.code === "CHARGES_SOCIALES")!;
    expect(c.valeurN).toBe(15);
    expect(c.valeurN1).toBe(24);
    expect(c.attendu).toBe(2_400_000);
    expect(c.ecart).toBe(-900_000);
    expect(c.statut).toBe("ECART");
  });
  it("reste cohérent si l'écart est sous le seuil", () => {
    const n = [L("661100", 10_000_000, 0), L("664100", 1_500_000, 0)];
    const n1 = [L("661100", 9_000_000, 0), L("664100", 2_160_000, 0)];
    expect(cadrages(n, n1, { seuil: 1_000_000 }).find((x) => x.code === "CHARGES_SOCIALES")!.statut).toBe("OK");
  });
  it("utilise le taux paramétré pour la TVA et ignore les à-nouveaux", () => {
    const n = [L("701100", 0, 10_000_000), L("411100", 11_800_000, 0), { ...L("443100", 0, 500_000), an: true }, L("443100", 0, 1_800_000)];
    const c = cadrages(n, [], { tauxTVA: 18, seuil: 0 }).find((x) => x.code === "TVA_COLLECTEE")!;
    expect(c.valeurN).toBe(18);
    expect(c.origineReference).toBe("PARAMETRE");
    expect(c.statut).toBe("OK");
  });
});

describe("tests sur les écritures", () => {
  const fin = new Date("2026-12-31T00:00:00Z");
  const e = (id: string, date: string, libelle = "Facture", extra: object = {}) => ({ id, date: new Date(`${date}T00:00:00Z`), createdAt: new Date(`${date}T10:00:00Z`), journal: "OD", piece: id, libelle, origine: "SAISIE", sourceModule: null, contrepasseeDe: null, ...extra });
  it("repère week-end, saisie tardive, capitaux propres, combinaisons, libellés vagues et montants ronds", () => {
    const ecritures = [
      e("a", "2026-03-07"), // samedi
      e("b", "2026-12-30", "Divers", { createdAt: new Date("2027-02-10T09:00:00Z") }),
      e("c", "2026-06-10"),
      e("d", "2026-06-11"),
      e("f", "2026-12-25"), // férié
      e("an", "2026-01-01", "À-nouveaux", { origine: "A_NOUVEAUX" }),
    ];
    const lignes = [
      { ecritureId: "a", compte: "601100", debit: 150_000, credit: 0 }, { ecritureId: "a", compte: "401100", debit: 0, credit: 150_000 },
      { ecritureId: "b", compte: "622000", debit: 300_000, credit: 0 }, { ecritureId: "b", compte: "408000", debit: 0, credit: 300_000 },
      { ecritureId: "c", compte: "121000", debit: 50_000, credit: 0 }, { ecritureId: "c", compte: "521000", debit: 0, credit: 50_000 },
      { ecritureId: "d", compte: "701100", debit: 80_000, credit: 0 }, { ecritureId: "d", compte: "571000", debit: 0, credit: 80_000 },
      { ecritureId: "f", compte: "601100", debit: 10_000, credit: 0 }, { ecritureId: "f", compte: "401100", debit: 0, credit: 10_000 },
      { ecritureId: "an", compte: "101000", debit: 0, credit: 1_000_000 }, { ecritureId: "an", compte: "521000", debit: 1_000_000, credit: 0 },
    ];
    const r = testsEcritures(ecritures, lignes, { fin, pays: "SN", seuil: 0 });
    const ids = (code: string) => r.tests.find((t) => t.code === code)!.ecritures.map((x) => x.id);
    expect(ids("WEEKEND_FERIE").sort()).toEqual(["a", "f"]);
    expect(ids("APRES_CLOTURE")).toEqual(["b"]);
    expect(ids("CAPITAUX_PROPRES")).toEqual(["c"]);
    expect(ids("COMBINAISONS")).toEqual(["d"]);
    expect(ids("LIBELLES_VAGUES")).toEqual(["b"]);
    expect(ids("MONTANTS_RONDS")).toEqual(["b"]);
    expect(r.priorites[0].id).toBe("b");
    expect(r.manuelles).toBe(5);
    // Le seuil écarte les petites écritures.
    expect(testsEcritures(ecritures, lignes, { fin, pays: "SN", seuil: 20_000 }).tests.find((t) => t.code === "WEEKEND_FERIE")!.ecritures.map((x) => x.id)).toEqual(["a"]);
  });
  it("benford : échantillon insuffisant puis conformité sur une série géométrique", () => {
    expect(benford([12, 34]).conformite).toBe("ECHANTILLON_INSUFFISANT");
    const serie = Array.from({ length: 2000 }, (_, i) => 10 * Math.pow(1.01, i));
    expect(["CONFORMITE_ETROITE", "CONFORMITE_ACCEPTABLE"]).toContain(benford(serie).conformite);
  });
});

describe("ajustements", () => {
  it("calcule l'incidence et conclut par rapport au seuil", () => {
    const charge = [{ compte: "601100", debit: 400_000, credit: 0 }, { compte: "408000", debit: 0, credit: 400_000 }];
    expect(impactAjustement(charge)).toEqual({ resultat: -400_000, capitauxPropres: -400_000 });
    const liste = [
      { id: "1", libelle: "Facture non parvenue", nature: "FACTUELLE" as const, statut: "REFUSE" as const, lignes: charge },
      { id: "2", libelle: "Provision", nature: "JUGEMENT" as const, statut: "ACCEPTE" as const, lignes: [{ compte: "681000", debit: 1_000_000, credit: 0 }, { compte: "284000", debit: 0, credit: 1_000_000 }] },
      { id: "3", libelle: "Petit écart", nature: "FACTUELLE" as const, statut: "PROPOSE" as const, lignes: [{ compte: "411000", debit: 5_000, credit: 0 }, { compte: "706000", debit: 0, credit: 5_000 }] },
    ];
    const s = syntheseAjustements(liste, { seuilSignification: 500_000, seuilInsignifiant: 25_000 });
    expect(s.corriges).toEqual({ nombre: 1, resultat: -1_000_000, capitauxPropres: -1_000_000 });
    expect(s.nonCorriges.resultat).toBe(-395_000);
    expect(s.nonCorriges.clairementInsignifiants).toBe(1);
    expect(s.niveau).toBe("PROCHE");
    expect(syntheseAjustements(liste, { seuilSignification: 300_000, seuilInsignifiant: 0 }).niveau).toBe("AU_DESSUS");
    expect(syntheseAjustements(liste, { seuilSignification: 0, seuilInsignifiant: 0 }).niveau).toBe("A_FIXER");
  });
});
