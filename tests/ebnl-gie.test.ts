import { describe, it, expect } from "vitest";
import { structureDe } from "@/lib/compta/parametres";
import { pairesPourFlux, etatsSycebnl, intituleEbnl } from "@/lib/compta/ebnl-journal";
import { lignesRepartitionGIE, resultatJournal } from "@/lib/compta/gie";
import { lignesGuidees } from "@/lib/compta/saisie-guidee";
import { COMPTES_PAR_DEFAUT } from "@/lib/compta/parametres";

describe("Nature de l'entité", () => {
  it("déduite de la forme juridique, sauf choix explicite", () => {
    expect(structureDe(null, "Association")).toBe("EBNL");
    expect(structureDe(null, "ONG")).toBe("EBNL");
    expect(structureDe(null, "G.I.E.")).toBe("GIE");
    expect(structureDe(null, "SARL")).toBe("SOCIETE");
    expect(structureDe("EBNL", "SARL")).toBe("EBNL");
  });
});

describe("SYCEBNL dans le journal", () => {
  it("intitulés, saisie d'un don et états", () => {
    expect(intituleEbnl("701100")).toBe("Cotisations des adhérents");
    const don = lignesGuidees({ type: "DON", montant: 50000, libelle: "Don", comptes: COMPTES_PAR_DEFAUT });
    expect(don.map((l) => [l.compte, l.debit, l.credit])).toEqual([["521100", 50000, 0], ["704100", 0, 50000]]);
    const lignes = don.map((l) => ({ ...l, ecritureId: "e1" }));
    const ecr = [{ id: "e1", date: new Date("2026-03-01"), libelle: "Don", origine: "SAISIE" }];
    expect(pairesPourFlux(ecr, lignes)).toEqual([{ date: "2026-03-01", libelle: "Don", debitCompte: "521100", creditCompte: "704100", montant: 50000 }]);
    const e = etatsSycebnl(lignes, ecr, 2026);
    expect(e.compteResultat.find((l) => l.ref === "XE")?.net).toBe(50000);
    expect(e.tft.lignes.find((l) => l.ref === "FC")?.montant).toBe(50000);
  });
});

describe("GIE", () => {
  it("répartit le bénéfice entre les membres sur le 463", () => {
    expect(resultatJournal([{ compte: "706100", debit: 0, credit: 1000 }, { compte: "605100", debit: 400, credit: 0 }])).toBe(600);
    const r = lignesRepartitionGIE(600, [{ nom: "A", quotePart: 50, parts: 0, valeurPart: 0, partsLiberees: 0, tiersId: "ta" }, { nom: "B", quotePart: 50, parts: 0, valeurPart: 0, partsLiberees: 0, tiersId: "tb" }], "463100", 2026);
    expect(r.lignes.map((l) => [l.compte, l.tiersId ?? null, l.debit, l.credit])).toEqual([["131000", null, 600, 0], ["463100", "ta", 0, 300], ["463100", "tb", 0, 300]]);
    expect(lignesRepartitionGIE(600, [{ nom: "A", quotePart: 60, parts: 0, valeurPart: 0, partsLiberees: 0, tiersId: "ta" }], "463100", 2026).erreur).toMatch(/100/);
  });
});
