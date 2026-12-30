import { describe, expect, it } from "vitest";
import { packMensuel } from "@/lib/conseil/daf";
import { comparer } from "@/lib/conseil/remuneration";
import { pointMort, simuler, volumeCompensateur } from "@/lib/conseil/point-mort";
import { AUDIT_SOCIAL, DIAGNOSTIC_GENERAL, scorer } from "@/lib/conseil/diagnostic";
import { classement, EXIGENCES_TYPES } from "@/lib/conseil/logiciel";
import { echeancier, orientation, passifParCategorie, signaux } from "@/lib/conseil/retournement";
import { texteLettreConseil } from "@/lib/conseil/lettre-conseil";

describe("conseil", () => {
  it("pack mensuel : écarts et indicateurs", () => {
    const p = packMensuel({ cumulN: [{ compte: "701", debit: 0, credit: 1000 }, { compte: "601", debit: 400, credit: 0 }, { compte: "661", debit: 300, credit: 0 }], cumulN1: [], moisCourant: [], bilan: [{ compte: "411", debit: 500, credit: 0 }, { compte: "521", debit: 200, credit: 0 }], budgets: [{ compte: "701", mensuel: [600, 600] }, { compte: "601", mensuel: [150, 150] }], mois: 2, joursEcoules: 60 });
    const ca = p.lignes.find((l) => l.cle === "CA")!;
    expect(ca.ecart).toBe(-200);
    expect(ca.aCommenter).toBe(true);
    expect(p.lignes.find((l) => l.cle === "ACHATS")!.defavorable).toBe(true);
    expect(p.resultat.reel).toBe(300);
    expect(p.indicateurs.dso).toBe(30);
    expect(p.indicateurs.tresorerie).toBe(200);
  });
  it("salaire ou dividendes", () => {
    const paie = (b: number) => ({ brut: b, net: b * 0.8, chargesPatronales: b * 0.2 });
    const [salaire, dividendes] = (comparer([{ libelle: "S", salaireBrutMensuel: 100_000, dividendesAnnuels: 0 }, { libelle: "D", salaireBrutMensuel: 0, dividendesAnnuels: 1_000_000 }], { benefice: 1_440_000, tauxIS: 30, tauxRetenueDividendes: 10 }, paie) as Record<string, unknown>[]);
    expect(salaire.netDirigeant).toBe(960_000);
    expect(salaire.impotSocietes).toBe(0);
    expect(dividendes.dividendesVerses).toBe(1_000_000);
    expect(dividendes.netDirigeant).toBe(900_000);
  });
  it("point mort", () => {
    const r = pointMort({ chiffreAffaires: 1000, charges: [{ compte: "601", libelle: "", montant: 600, variable: true }, { compte: "661", libelle: "", montant: 300, variable: false }] });
    expect(r.seuil).toBe(750);
    expect(r.margeSecurite).toBe(250);
    expect(simuler(r, 0, 10).resultat).toBe(140);
    expect(volumeCompensateur(40, 10)).toBe(33.3);
  });
  it("diagnostic et audit social", () => {
    const r = scorer(DIAGNOSTIC_GENERAL, { F1: { reponse: "OUI" }, F2: { reponse: "NON" }, O1: { reponse: "PARTIEL" } });
    expect(r.parDomaine[0].score).toBe(50);
    expect(r.recommandations[0].priorite).toBe("HAUTE");
    expect(scorer(AUDIT_SOCIAL, {}).global).toBeNull();
  });
  it("choix de logiciel : élimination", () => {
    const ex = EXIGENCES_TYPES.slice(0, 3).map((e, i) => ({ ...e, id: String(i) }));
    const r = classement(ex, [{ id: "a", nom: "A", notes: { 0: 5, 1: 2, 2: 5 }, licenceAnnuelle: 0, miseEnPlace: 0, commentaire: "" }, { id: "b", nom: "B", notes: { 0: 4, 1: 4, 2: 3 }, licenceAnnuelle: 0, miseEnPlace: 0, commentaire: "" }]);
    expect(r[0].nom).toBe("B");
    expect(r[1].elimine.length).toBe(1);
  });
  it("retournement", () => {
    expect(passifParCategorie([{ compte: "441", solde: -500 }, { compte: "401", solde: -300 }, { compte: "411", solde: 100 }]).map((x) => x.categorie)).toEqual(["FISCAL", "FOURNISSEUR"]);
    const s = signaux({ soldes: [{ compte: "101", solde: -1000 }, { compte: "521", solde: 100 }], capitalSocial: 1000, resultat: -700, tresorerieMensuelleDisponible: 50, passifEchu: 500 });
    expect(s.alertes.filter((a) => a.niveau === "ALERTE")).toHaveLength(2);
    expect(orientation({ cessationPaiements: false, depuisJours: null, redressable: true }).urgence).toBe(false);
    expect(orientation({ cessationPaiements: true, depuisJours: 10, redressable: false }).procedure).toMatch(/Liquidation/);
    const e = echeancier([{ id: "1", nom: "X", categorie: "FOURNISSEUR", montant: 1200, echu: 0, privilegie: false, proposition: { moratoireMois: 2, nbEcheances: 12, abandonPct: 25 } }]);
    expect(e.total).toBe(900);
    expect(e.parMois[1]).toBe(0);
    expect(e.parMois[2]).toBe(75);
  });
  it("lettre de conseil : avertissement sur les honoraires de résultat", () => {
    const t = texteLettreConseil({ cabinet: "C", client: "X", type: "Diagnostic d'entreprise", contexte: "c", objectifs: "o", livrables: [], mode: "MIXTE_RESULTAT", forfaitHT: 1000, tauxHoraire: 0, heuresEstimees: 0, partResultat: "1 %", exclusions: "", date: new Date() });
    expect(t).toMatch(/déontologie/);
  });
});
