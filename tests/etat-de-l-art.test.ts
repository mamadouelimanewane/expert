import { describe, expect, it } from "vitest";
import { certifierAvoirFne, certifierFne, taxeDe, templateDe, verifierConfigFne, verifierFne, versPayloadFne, type FactureFne } from "@/lib/efacture/cote-ivoire";
import { demanderPaiement, etatPreparation, verifierDemande } from "@/lib/paiements/pi-spi";
import { retardSaisie, scorerEcritures, testBenford, type EcritureAuditee } from "@/lib/audit/score-ecritures";
import { signauxDossier, type LigneSignal } from "@/lib/portefeuille/signaux";
import { etatDepuisResultat, synthese } from "@/lib/cloture/continue";
import { libelleDeclencheur, prochainLancement, verifierProcedure } from "@/lib/procedures/procedures";
import { cleAutoriseeMcp } from "@/lib/mcp/acces";
import { fraicheur, messageUtilisateur } from "@/lib/fiscalite/recherche-sourcee";

const facture = (o: Partial<FactureFne> = {}): FactureFne => ({
  numero: "F-2026-001",
  client: { nom: "Société Alpha", ncc: "1234567A", email: "compta@alpha.ci", telephone: "0700000000", pays: "CI" },
  lignes: [{ designation: "Honoraires de tenue", quantite: 2, prixUnitaireHT: 150000.4 }],
  tauxTva: 18,
  ...o,
});
const config = { url: "http://54.247.95.108/ws/", cle: "cle-de-test-1234567890", pointDeVente: "PDV1", etablissement: "Siège" };

describe("FNE Côte d'Ivoire", () => {
  it("choisit le modèle de facture", () => {
    expect(templateDe({ nom: "A", ncc: "1234567A", pays: "CI" })).toBe("B2B");
    expect(templateDe({ nom: "A", pays: "CI" })).toBe("B2C");
    expect(templateDe({ nom: "A", pays: "SN" })).toBe("B2F");
    expect(templateDe({ nom: "A", public: true, pays: "CI" })).toBe("B2G");
  });
  it("traduit les taux de TVA en codes DGI et exige le motif d'une exonération", () => {
    expect(taxeDe(18)).toBe("TVA");
    expect(taxeDe(9)).toBe("TVAB");
    expect(taxeDe(0)).toBeNull();
    expect(taxeDe(0, "CONVENTIONNELLE")).toBe("TVAC");
    expect(taxeDe(0, "LEGALE")).toBe("TVAD");
    expect(verifierFne(facture({ tauxTva: 0 })).conforme).toBe(false);
    expect(verifierFne(facture({ tauxTva: 10 })).erreurs.join()).toContain("non prévu");
  });
  it("exige e-mail et téléphone du client", () => {
    const v = verifierFne(facture({ client: { nom: "B", pays: "CI" } }));
    expect(v.conforme).toBe(false);
    expect(v.erreurs.length).toBe(2);
  });
  it("produit le corps attendu par /external/invoices/sign", () => {
    const p = versPayloadFne(facture(), config);
    expect(p).toMatchObject({ invoiceType: "sale", template: "B2B", isRne: false, clientNcc: "1234567A", pointOfSale: "PDV1", establishment: "Siège", paymentMethod: "transfer" });
    expect(p.items[0]).toEqual({ description: "Honoraires de tenue", quantity: 2, amount: 150000, taxes: ["TVA"] });
    expect("clientNcc" in versPayloadFne(facture({ client: { nom: "P", email: "p@x.ci", telephone: "07", pays: "CI" } }), config)).toBe(false);
  });
  it("n'envoie rien sans configuration et n'invente aucune référence", async () => {
    const r = await certifierFne(null, versPayloadFne(facture(), config));
    expect(r.statut).toBe("NON_CONFIGUREE");
    expect(r.reference).toBeUndefined();
  });
  it("appelle la DGI avec le jeton Bearer et lit la réponse", async () => {
    let appel: { url: string; init: RequestInit } | null = null;
    const faux = (async (url: string, init: RequestInit) => {
      appel = { url, init };
      return new Response(JSON.stringify({ ncc: "9999999X", reference: "9999999X26000000001", token: "https://verif/abc", warning: false, balance_sticker: 120, invoice: { id: "inv-1", items: [{ id: "it-1" }] } }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await certifierFne(config, versPayloadFne(facture(), config), faux);
    expect(appel!.url).toBe("http://54.247.95.108/ws/external/invoices/sign");
    expect((appel!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${config.cle}`);
    expect(r).toMatchObject({ statut: "CERTIFIEE", reference: "9999999X26000000001", invoiceId: "inv-1", itemIds: ["it-1"], stickers: 120 });
  });
  it("rapporte un refus de la DGI sans le masquer", async () => {
    const faux = (async () => new Response(JSON.stringify({ message: "NCC inconnu" }), { status: 400 })) as unknown as typeof fetch;
    const r = await certifierFne(config, versPayloadFne(facture(), config), faux);
    expect(r.statut).toBe("ECHEC");
    expect(r.message).toContain("NCC inconnu");
  });
  it("certifie un avoir sur l'identifiant DGI de la facture", async () => {
    let url = "";
    const faux = (async (u: string) => { url = u; return new Response(JSON.stringify({ reference: "A123", token: "t" }), { status: 201 }); }) as unknown as typeof fetch;
    const r = await certifierAvoirFne(config, "inv-1", [{ id: "it-1", quantity: 2 }], faux);
    expect(url).toBe("http://54.247.95.108/ws/external/invoices/inv-1/refund");
    expect(r.statut).toBe("CERTIFIEE");
    expect((await certifierAvoirFne(config, "", [], faux)).statut).toBe("ECHEC");
  });
  it("contrôle la configuration saisie", () => {
    expect(verifierConfigFne({ url: "pas une url" }).length).toBe(3);
    expect(verifierConfigFne(config)).toEqual([]);
  });
});

describe("PI-SPI", () => {
  it("reste inactif tant qu'aucun partenaire n'est branché", async () => {
    expect(etatPreparation(null).etape).toBe("AUCUN_PARTENAIRE");
    expect(etatPreparation({ partenaire: "Banque X" }).etape).toBe("PARTENAIRE_SANS_ADAPTATEUR");
    const r = await demanderPaiement(null, { reference: "F1", montant: 50000, libelle: "Honoraires" });
    expect(r.statut).toBe("NON_BRANCHE");
  });
  it("valide une demande de paiement", () => {
    expect(verifierDemande({ reference: "", montant: 10.5, libelle: "" }).length).toBe(3);
  });
});

describe("Score de risque : saisie tardive et Benford", () => {
  it("mesure le retard de saisie depuis la fin du mois", () => {
    expect(retardSaisie("2026-03-10", "2026-05-15")).toBe(45);
    expect(retardSaisie("2026-03-10", "2026-03-20")).toBeLessThan(0);
  });
  it("signale une écriture saisie très tard", () => {
    const e: EcritureAuditee = { id: "1", date: "2026-03-10", libelle: "Achat fournitures", montant: 12345, debitCompte: "604000", creditCompte: "401000", saisieLe: "2026-06-01T10:00:00Z" };
    const [s] = scorerEcritures([e], { finExercice: "2026-12-31" });
    expect(s.indicateurs.map((i) => i.code)).toContain("SAISIE_TARDIVE");
  });
  it("juge conforme une population qui suit Benford, et non conforme une population trafiquée", () => {
    const naturels = Array.from({ length: 2000 }, (_, i) => Math.round(10 ** (3 + (i * 0.6180339887) % 3)));
    expect(["CONFORME", "ACCEPTABLE"]).toContain(testBenford(naturels).conformite);
    const truques = Array.from({ length: 1000 }, (_, i) => 900_000 + i * 37);
    const t = testBenford(truques);
    expect(t.conformite).toBe("NON_CONFORME");
    expect(t.enExces).toContain(9);
    expect(testBenford([1, 2, 3]).conformite).toBe("INSUFFISANT");
  });
});

describe("Signaux du portefeuille", () => {
  const ligne = (date: string, montant: number, debit: string, credit: string): LigneSignal => ({ date, montant, debitCompte: debit, creditCompte: credit });
  it("repère une trésorerie en baisse et une TVA anormale", () => {
    const lignes: LigneSignal[] = [];
    for (const m of ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10"]) lignes.push(ligne(`${m}-10`, 1_000_000, "411000", "443100"));
    lignes.push(ligne("2026-11-10", 200_000, "411000", "443100"));
    lignes.push(ligne("2026-10-20", 3_000_000, "401000", "521000"));
    lignes.push(ligne("2026-11-20", 2_000_000, "401000", "521000"));
    const s = signauxDossier({ clientId: "c", client: "Alpha", lignes, moisReference: "2026-11", demandesEnAttente: [{ depuisJours: 40 }, { depuisJours: 10 }] });
    const codes = s.map((x) => x.code);
    expect(codes).toContain("TRESORERIE_BAISSE");
    expect(codes).toContain("TVA_ANORMALE");
    expect(codes).toContain("CLIENT_SILENCIEUX");
  });
  it("reste silencieux sur un dossier sans histoire", () => {
    expect(signauxDossier({ clientId: "c", client: "B", lignes: [], moisReference: "2026-11", demandesEnAttente: [] })).toEqual([]);
  });
});

describe("Clôture en continu", () => {
  it("classe un dossier selon ses contrôles et propositions", () => {
    const base = { periode: "2026-12", client: "Alpha", ecarts: [], synthese: null };
    const pret = etatDepuisResultat("c1", { ...base, avancement: 100, controles: [{ id: "a", libelle: "Banque", etat: "ok", detail: "" }], propositions: [] }, new Date());
    expect(pret.etat).toBe("PRET");
    const bloque = etatDepuisResultat("c2", { ...base, avancement: 20, controles: Array.from({ length: 5 }, (_, i) => ({ id: String(i), libelle: `C${i}`, etat: "a_faire" as const, detail: "à faire" })), propositions: [] }, new Date());
    expect(bloque.etat).toBe("BLOQUE");
    expect(bloque.prochaineAction).toContain("C0");
    expect(synthese([pret, bloque])).toMatchObject({ dossiers: 2, prets: 1, bloques: 1, avancementMoyen: 60 });
  });
});

describe("Procédures du cabinet", () => {
  it("programme le prochain passage", () => {
    expect(prochainLancement("MENSUELLE", 5, new Date("2026-12-28T10:00:00Z")).toISOString()).toBe("2027-01-05T07:00:00.000Z");
    expect(prochainLancement("MENSUELLE", 5, new Date("2026-12-02T10:00:00Z")).toISOString()).toBe("2026-12-05T07:00:00.000Z");
    // 2026-12-28 est un lundi : le lundi suivant.
    expect(prochainLancement("HEBDOMADAIRE", 1, new Date("2026-12-28T10:00:00Z")).toISOString()).toBe("2027-01-04T07:00:00.000Z");
    expect(prochainLancement("HEBDOMADAIRE", 3, new Date("2026-12-28T10:00:00Z")).toISOString()).toBe("2026-12-30T07:00:00.000Z");
  });
  it("valide une procédure", () => {
    expect(verifierProcedure({ nom: "Relances", action: "RELANCE_PIECES", frequence: "MENSUELLE", jour: 5 })).toEqual([]);
    expect(verifierProcedure({ nom: "x", action: "SUPPRIMER_TOUT", frequence: "HEBDOMADAIRE", jour: 9 }).length).toBe(3);
    expect(libelleDeclencheur("MENSUELLE", 1)).toBe("le 1er de chaque mois");
  });
});

describe("MCP et base juridique", () => {
  it("n'ouvre le MCP qu'aux clés de lecture", () => {
    expect(cleAutoriseeMcp([])).toBe(true);
    expect(cleAutoriseeMcp(["lecture"])).toBe(true);
    expect(cleAutoriseeMcp(["ecritures:ecrire"])).toBe(false);
  });
  it("signale les textes non vérifiés ou anciens", () => {
    const maintenant = new Date("2026-12-28T00:00:00Z");
    expect(fraicheur(null, maintenant).statut).toBe("NON_VERIFIE");
    expect(fraicheur("2026-06-01", maintenant).statut).toBe("VERIFIE");
    expect(fraicheur("2025-06-01", maintenant).statut).toBe("A_REVERIFIER");
    const msg = messageUtilisateur("Taux ?", [{ texteId: "t", titre: "CGI", source: "CGI", reference: "art. 1", url: null, extrait: "…", score: 1, version: "LF 2026", verifieLe: null }]);
    expect(msg).toContain("version : LF 2026");
    expect(msg).toContain("non vérifié");
  });
});
