import { describe, expect, it } from "vitest";
import { echantillon, pointer } from "@/lib/agents/pointage";
import { santeDossier } from "@/lib/agents/portefeuille";
import { conseilTarifaire } from "@/lib/commercial/conseil-tarifaire";

describe("agent de pointage", () => {
  const e = (id: string, montant: number, libelle: string, date = "2026-03-10") => ({ id, date, libelle, montant, debitCompte: "601100", creditCompte: "401000" });
  it("rapproche, signale les écarts et ce qui manque", () => {
    const r = pointer(
      [e("a", 1_180_000, "Facture SENELEC mars"), e("b", 500_000, "Achat ciment Sococim"), e("c", 250_000, "Divers")],
      [
        { id: "p1", nom: "senelec.pdf", fournisseur: "SENELEC", numero: null, date: "2026-03-08", totalTTC: 1_180_000 },
        { id: "p2", nom: "sococim.jpg", fournisseur: "SOCOCIM Industries", numero: null, date: "2026-03-11", totalTTC: 520_000 },
      ],
    );
    expect(r.map((x) => x.statut)).toEqual(["JUSTIFIEE", "ECART", "NON_JUSTIFIEE"]);
    expect(r[1].ecartMontant).toBe(20_000);
  });
  it("tire un échantillon clés + systématique", () => {
    const lignes = Array.from({ length: 100 }, (_, i) => ({ montant: (i + 1) * 10_000 }));
    const s = echantillon(lignes, 900_000, 20);
    expect(s).toHaveLength(20);
    expect(s.filter((x) => x.montant >= 900_000)).toHaveLength(11);
  });
});

describe("santé du portefeuille", () => {
  it("note un dossier", () => {
    const base = { ecrituresEnAttente: 0, lignesAttente471: 0, piecesAReclamer: 0, demandesEnRetard: 0, declarationsEnRetard: 0, declarationsSous7Jours: 0, joursDepuisDerniereEcriture: 5, honorairesImpayes: 0, avancementCloture: 100 };
    expect(santeDossier(base)).toEqual({ note: 100, etat: "A_JOUR", points: [] });
    const r = santeDossier({ ...base, declarationsEnRetard: 2, ecrituresEnAttente: 40, joursDepuisDerniereEcriture: 60 });
    expect(r.etat).toBe("EN_RETARD");
    expect(r.points).toHaveLength(3);
  });
});

describe("conseil tarifaire", () => {
  it("propose une fourchette par tranche de chiffre d'affaires", () => {
    const refs = [120_000, 150_000, 180_000, 200_000].map((m) => ({ mensuelHT: m, chiffreAffaires: 200_000_000, type: "ACCOUNTING" }));
    refs.push({ mensuelHT: 900_000, chiffreAffaires: 8_000_000_000, type: "ACCOUNTING" });
    const c = conseilTarifaire(refs, { chiffreAffaires: 300_000_000 });
    expect(c).toMatchObject({ suffisant: true, reference: "tranche", bas: 145_000, median: 165_000, haut: 185_000, nombre: 4 });
    expect(conseilTarifaire(refs.slice(0, 2), { chiffreAffaires: null }).suffisant).toBe(false);
  });
});
