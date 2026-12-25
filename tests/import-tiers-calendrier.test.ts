import { describe, it, expect } from "vitest";
import { ecrituresDepuisExport, lireCsv, tiersDepuisFichier } from "@/lib/compta/import-journal";
import { etatEcheance } from "@/lib/compta/calendrier";

describe("Import Sage : tiers et comptes auxiliaires", () => {
  it("lit un fichier des tiers Sage", () => {
    const r = tiersDepuisFichier(lireCsv("Numéro;Intitulé;Type;Compte collectif;NINEA;Téléphone\nCDIOP;Diop SARL;Client;411100;123456;77 000 00 00\nFSEN;Senelec;Fournisseur;;;\n"));
    expect(r.ok && r.tiers.map((t) => [t.code, t.type, t.compteCollectif])).toEqual([["CDIOP", "CLIENT", "411100"], ["FSEN", "FOURNISSEUR", "401100"]]);
  });
  it("garde le compte tiers et l'échéance d'un export d'écritures", () => {
    const r = ecrituresDepuisExport(lireCsv("Journal;Date;Pièce;Compte;Compte tiers;Libellé;Débit;Crédit;Date échéance\nVE;15/01/2026;F1;411100;CDIOP;Facture;118000;;14/02/2026\nVE;15/01/2026;F1;701100;;Facture;;100000;\nVE;15/01/2026;F1;443100;;Facture;;18000;\n"));
    expect(r.ok).toBe(true);
    if (r.ok) { const l = r.ecritures[0].lignes[0]; expect(l.tiersCode).toBe("CDIOP"); expect(l.echeance).toBe("2026-02-14"); expect(r.ecritures[0].lignes[1].tiersCode).toBeUndefined(); }
  });
});

describe("Calendrier fiscal", () => {
  const auj = new Date("2026-03-05");
  it("états d'une échéance", () => {
    expect(etatEcheance({ echeance: new Date("2026-03-15"), declaration: null }, auj)).toBe("A_PREPARER");
    expect(etatEcheance({ echeance: new Date("2026-03-15"), declaration: { status: "DRAFT" } }, auj)).toBe("PREPAREE");
    expect(etatEcheance({ echeance: new Date("2026-02-15"), declaration: null }, auj)).toBe("EN_RETARD");
    expect(etatEcheance({ echeance: new Date("2026-02-15"), declaration: { status: "SUBMITTED" } }, auj)).toBe("DEPOSEE");
    expect(etatEcheance({ echeance: new Date("2026-06-15"), declaration: null }, auj)).toBe("A_VENIR");
  });
});
