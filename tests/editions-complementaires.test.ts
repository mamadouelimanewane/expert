import { describe, expect, it } from "vitest";
import { balanceAnalytique, echeancier, grandLivreTiers } from "@/lib/compta/editions";
import { feuillesEdition } from "@/lib/compta/export-xlsx";

const D = (s: string) => new Date(`${s}T00:00:00Z`);
const tiers = [{ id: "c1", code: "C001", nom: "Client A", compteCollectif: "411000", type: "CLIENT" }, { id: "f1", code: "F001", nom: "Fournisseur B", compteCollectif: "401000", type: "FOURNISSEUR" }];
const ecritures = [{ id: "e1", journal: "VT", numero: 1, date: D("2026-11-02"), piece: "F1", libelle: "Facture", origine: "SAISIE" }, { id: "e2", journal: "AC", numero: 1, date: D("2026-12-10"), piece: "A1", libelle: "Achat", origine: "SAISIE" }, { id: "e3", journal: "BQ", numero: 1, date: D("2026-12-15"), piece: "R1", libelle: "Règlement", origine: "SAISIE" }];
const lignes = [
  { ecritureId: "e1", compte: "411000", libelle: "Facture F1", debit: 1_180_000, credit: 0, date: D("2026-11-02"), tiersId: "c1", lettrage: null, echeance: D("2026-12-02") },
  { ecritureId: "e1", compte: "701000", libelle: "Facture F1", debit: 0, credit: 1_000_000, date: D("2026-11-02"), ventilation: [{ sectionId: "s1", pct: 60 }, { sectionId: "s2", pct: 40 }] },
  { ecritureId: "e2", compte: "401000", libelle: "Achat A1", debit: 0, credit: 590_000, date: D("2026-12-10"), tiersId: "f1", lettrage: null, echeance: D("2027-02-15") },
  { ecritureId: "e2", compte: "601000", libelle: "Achat A1", debit: 500_000, credit: 0, date: D("2026-12-10"), ventilation: [{ sectionId: "s1", pct: 100 }] },
  { ecritureId: "e3", compte: "411000", libelle: "Acompte", debit: 0, credit: 180_000, date: D("2026-12-15"), tiersId: "c1", lettrage: null, echeance: null },
];

describe("éditions complémentaires", () => {
  it("grand livre des tiers avec solde progressif", () => {
    const gl = grandLivreTiers(ecritures, lignes, tiers);
    const a = gl.find((t) => t.code === "C001")!;
    expect(a.mouvements.map((m) => m.solde)).toEqual([1_180_000, 1_000_000]);
    expect(gl.find((t) => t.code === "F001")!.solde).toBe(-590_000);
  });
  it("échéancier : échu, à venir, sans échéance", () => {
    const c = echeancier(lignes, tiers, D("2026-12-31"), "CLIENT");
    expect(c.totaux[0]).toBe(1_180_000); // échu
    expect(c.totaux[5]).toBe(-180_000); // acompte sans échéance
    expect(c.total).toBe(1_000_000);
    const f = echeancier(lignes, tiers, D("2026-12-31"), "FOURNISSEUR");
    expect(f.totaux[2]).toBe(590_000); // 31 à 60 jours
  });
  it("balance analytique par section", () => {
    const a = balanceAnalytique(lignes, [{ id: "s1", axe: "ACTIVITE", code: "A", libelle: "Négoce" }, { id: "s2", axe: "ACTIVITE", code: "B", libelle: "Services" }]);
    expect(a.sections.find((s) => s.code === "A")!.resultat).toBe(100_000);
    expect(a.sections.find((s) => s.code === "B")!.produits).toBe(400_000);
    expect(a.nonVentile).toBe(0);
  });
  it("chaque nouvelle édition s'exporte en Excel", () => {
    const tl = grandLivreTiers(ecritures, lignes, tiers);
    expect(feuillesEdition("grand-livre-tiers", { tiersGL: tl })[0].lignes.length).toBe(4);
    const e = feuillesEdition("echeancier", { clients: echeancier(lignes, tiers, D("2026-12-31"), "CLIENT"), fournisseurs: echeancier(lignes, tiers, D("2026-12-31"), "FOURNISSEUR") });
    expect(e.map((f) => f.nom)).toEqual(["Clients à encaisser", "Fournisseurs à payer"]);
    expect(feuillesEdition("immobilisations", { registre: [], tableau: [] }).length).toBe(2);
  });
});
