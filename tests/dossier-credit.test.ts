import { describe, expect, it } from "vitest";
import { activiteMensuelle, agregerParMois, capaciteRemboursement, capitalPourEcheance, echeanceConstante, mouvementsDepuisEcritures, natureParLibelle, piecesRequises, pointsAttention, statistiquesActivite, tableauRemboursement, type Mouvement } from "@/lib/conseil/dossier-credit";
import { fondsPourPays, FONDS_GARANTIE } from "@/lib/conseil/fonds-garantie";
import { promptDossierCredit } from "@/lib/conseil/dossier-credit-redaction";

const fin = new Date(Date.UTC(2026, 10, 30)); // 30/11/2026
// Boutique : 1 500 000 encaissés et 1 100 000 décaissés par mois, échéance de prêt existante 100 000, un déblocage exclu.
function mouvements(): Mouvement[] {
  const m: Mouvement[] = [];
  for (let k = 0; k < 12; k++) {
    const mois = new Date(Date.UTC(2025, 11 + k, 10)).toISOString().slice(0, 10);
    m.push({ date: mois, montant: 1_500_000, sens: "IN", libelle: "Ventes", source: "BANQUE" });
    m.push({ date: mois, montant: 1_100_000, sens: "OUT", libelle: "Achats marchandises", source: "BANQUE" });
    m.push({ date: mois, montant: 100_000, sens: "OUT", libelle: "Échéance prêt n°123", source: "BANQUE" });
  }
  m.push({ date: "2026-03-02", montant: 2_000_000, sens: "IN", libelle: "Déblocage crédit équipement", source: "BANQUE" });
  m.push({ date: "2026-03-05", montant: 500_000, sens: "OUT", libelle: "Virement interne vers compte épargne", source: "BANQUE" });
  return m;
}

describe("activité retracée", () => {
  it("nature d'après le libellé", () => {
    expect(natureParLibelle("IN", "Déblocage du prêt")).toBe("EXCLU");
    expect(natureParLibelle("OUT", "Remboursement crédit mars")).toBe("ECHEANCE");
    expect(natureParLibelle("OUT", "Virement interne")).toBe("EXCLU");
    expect(natureParLibelle("IN", "Vente client Diop")).toBe("EXPLOITATION");
  });
  it("douze mois, déblocage et virement interne exclus, échéances à part", () => {
    const mois = activiteMensuelle(mouvements(), fin);
    expect(mois).toHaveLength(12);
    expect(mois[0].mois).toBe("2025-12");
    expect(mois[11].mois).toBe("2026-11");
    const mars = mois.find((m) => m.mois === "2026-03")!;
    expect(mars.encaissements).toBe(1_500_000);
    expect(mars.exclus).toBe(2_500_000);
    expect(mars.echeances).toBe(100_000);
    const s = statistiquesActivite(mois);
    expect(s.moisCouverts).toBe(12);
    expect(s.excedentRetenu).toBe(400_000);
    expect(s.echeancesExistantes).toBe(100_000);
    expect(s.regularite).toBe(0);
  });
  it("mouvements tirés des écritures : contrepartie 16 et 10", () => {
    const L = (e: string, compte: string, debit: number, credit: number) => ({ ecritureId: e, date: "2026-05-10", compte, debit, credit });
    const mv = mouvementsDepuisEcritures([
      L("v", "521000", 800_000, 0), L("v", "411000", 0, 800_000),
      L("p", "521000", 5_000_000, 0), L("p", "162000", 0, 5_000_000),
      L("r", "162000", 90_000, 0), L("r", "671000", 10_000, 0), L("r", "521000", 0, 100_000),
      L("a", "571000", 1_000_000, 0), L("a", "101000", 0, 1_000_000),
      L("t", "571000", 200_000, 0), L("t", "585000", 0, 200_000),
    ]);
    expect(mv.find((m) => m.montant === 800_000)?.nature).toBe("EXPLOITATION");
    expect(mv.find((m) => m.montant === 5_000_000)?.nature).toBe("EXCLU");
    expect(mv.find((m) => m.montant === 100_000)?.nature).toBe("ECHEANCE");
    expect(mv.find((m) => m.montant === 1_000_000)?.nature).toBe("EXCLU");
    expect(mv.find((m) => m.montant === 200_000)?.nature).toBe("EXPLOITATION"); // 58 n'est pas de la trésorerie : seule la caisse bouge
  });
  it("agrégats d'un relevé déposé", () => {
    const a = agregerParMois(mouvements());
    expect(a.fin).toBe("2026-11-30");
    expect(a.mois).toHaveLength(12);
  });
});

describe("capacité de remboursement", () => {
  const stats = statistiquesActivite(activiteMensuelle(mouvements(), fin));
  it("échéance et capital réciproques", () => {
    const e = echeanceConstante(3_000_000, 12, 24);
    expect(Math.round(capitalPourEcheance(e, 12, 24))).toBe(3_000_000);
  });
  it("montant maximal : excédent / 1,3 − échéances existantes", () => {
    const k = capaciteRemboursement(stats, { montant: 8_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 500_000, coutProjet: 8_500_000 });
    expect(k.echeanceSupportable).toBe(Math.round(400_000 / 1.3 - 100_000));
    expect(k.montantMax).toBe(Math.round(capitalPourEcheance(400_000 / 1.3 - 100_000, 12, 24)));
    expect(k.verdict).toBe("EXCESSIVE");
    const ok = capaciteRemboursement(stats, { montant: 3_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 });
    expect(ok.variantes.find((v) => v.dureeMois === 60)!.montantMax).toBeGreaterThan(ok.montantMax);
    const faible = capaciteRemboursement(stats, { montant: 6_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 });
    expect(faible.verdict).toBe("LIMITE");
    expect(capaciteRemboursement(stats, { montant: 3_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 }).verdict).toBe("COHERENTE");
  });
  it("tableau de remboursement : différé puis capital remboursé en entier", () => {
    const t = tableauRemboursement(1_200_000, 12, 14, 2);
    expect(t.lignes[0].capital).toBe(0);
    expect(t.lignes[0].interets).toBe(12_000);
    expect(t.lignes.reduce((s, l) => s + l.capital, 0)).toBeCloseTo(1_200_000, -1);
    expect(t.lignes.at(-1)!.restant).toBe(0);
  });
  it("points d'attention : historique court, demande excessive, sans garantie", () => {
    const court = statistiquesActivite(activiteMensuelle(mouvements().filter((m) => m.date >= "2026-08"), fin));
    const k = capaciteRemboursement(court, { montant: 10_000_000, dureeMois: 12, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 });
    const p = pointsAttention(court, k, { montant: 10_000_000, dureeMois: 12, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 }, []);
    expect(p[0].niveau).toBe("bloquant");
    expect(p.some((x) => x.texte.includes("4 mois"))).toBe(true);
    expect(p.some((x) => x.texte.includes("Aucune garantie"))).toBe(true);
  });
});

describe("pièces, fonds de garantie et rédaction", () => {
  it("pièces selon la forme et l'objet", () => {
    const p = piecesRequises("SOCIETE", "achat d'un véhicule de livraison", true).map((x) => x.cle);
    expect(p).toEqual(expect.arrayContaining(["statuts", "etats", "devis"]));
    expect(piecesRequises("INDIVIDUELLE", "stock", false).map((x) => x.cle)).toContain("commandes");
  });
  it("fonds : nationaux puis régionaux, tous sourcés", () => {
    expect(fondsPourPays("SN")[0].sigle).toBe("FONGIP");
    expect(fondsPourPays("GW").every((f) => f.pays === "REGION")).toBe(true);
    expect(FONDS_GARANTIE.every((f) => /^https:\/\//.test(f.source))).toBe(true);
  });
  it("prompt : pas d'embellissement, chiffres du dossier", () => {
    const stats = statistiquesActivite(activiteMensuelle(mouvements(), fin));
    const capacite = capaciteRemboursement(stats, { montant: 8_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, couvertureCible: 1.3, apport: 0, coutProjet: 0 });
    const calcul = { fin: "2026-11-30", mois: [], stats, capacite, tableau: null, points: [], pieces: [], fonds: [], fondsReleveLe: "2026-12-26" };
    const { systeme, utilisateur } = promptDossierCredit("lettre", { nom: "Boutique", pays: "SN", banque: null, objet: "stock", description: null, montant: 8_000_000, dureeMois: 24, tauxAnnuel: 12, differeMois: 0, apport: 0, coutProjet: 0, typeEntreprise: "INDIVIDUELLE", garanties: [] }, calcul);
    expect(systeme).toContain("N'embellis pas");
    expect(utilisateur).toContain("demande excessive");
  });
});
