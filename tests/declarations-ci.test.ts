import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { ficheJuridiqueSchema, lireFiche, repartitionCapital } from "@/lib/clients/fiche-juridique";
import { classeurDeclarationCI, manquantsDeclaration } from "@/lib/clients/declarations-ci";

const client = { raisonSociale: "Sotra Négoce SARL", formeJuridique: "SARL", rccm: "CI-ABJ-2020-B-123", ncc: "2012345A", adresse: "Plateau, Abidjan", ville: "Abidjan", telephone: "+225 07 00 00 00", email: "contact@sotra.ci", regimeFiscal: "REEL_NORMAL" };
const cabinet = { nom: "Cabinet Témoin", ncc: "1999999Z", adresse: "Cocody, Abidjan", email: "cab@temoin.ci", telephone: "+225 01 00 00 00" };
const lignes = (buf: Buffer) => XLSX.utils.sheet_to_json<(string | number)[]>(XLSX.read(buf, { type: "buffer" }).Sheets[XLSX.read(buf, { type: "buffer" }).SheetNames[0]], { header: 1 });

describe("fiche juridique", () => {
  it("une fiche vide ou invalide donne une fiche par défaut", () => {
    expect(lireFiche(null).associes).toEqual([]);
    expect(lireFiche({ capitalSocial: "x" }).capitalSocial).toBeNull();
  });
  it("répartition du capital et écart", () => {
    const f = ficheJuridiqueSchema.parse({ capitalSocial: 1_000_000, associes: [{ nom: "A", montant: 600_000 }, { nom: "B", montant: 300_000 }] });
    const r = repartitionCapital(f);
    expect(r.lignes.map((l) => l.pourcentage)).toEqual([60, 30]);
    expect(r.ecart).toBe(100_000);
  });
});

describe("déclarations Côte d'Ivoire", () => {
  const f = ficheJuridiqueSchema.parse({
    sigle: "SN", capitalSocial: 1_000_000, codeCdi: "CDI-PLATEAU",
    associes: Array.from({ length: 8 }, (_, i) => ({ nom: `Associé ${i + 1}`, nationalite: "Ivoirienne", montant: 125_000 })),
    dirigeant: { nom: "Koné Awa", qualite: "Gérante" }, localisation: { commune: "Plateau" },
    activitePrincipale: { nature: "Commerce de gros", debut: "2020-03-01" }, obligations: ["TVA", "Patente"],
    cessation: { date: "2026-11-30", motif: "Dissolution", impotsDus: ["TVA"] },
  });
  it("DFE : rubriques remplies, régime d'après le dossier, état annexé au-delà de six associés", () => {
    const l = lignes(classeurDeclarationCI("DFE", client, f, cabinet));
    expect(l.find((x) => x[0] === "Raison sociale")?.[1]).toBe("Sotra Négoce SARL");
    expect(l.find((x) => x[0] === "Régime d'imposition")?.[1]).toBe("RNI X");
    expect(l.find((x) => x[0] === "TVA")?.[1]).toBe("X");
    expect(l.filter((x) => x[0] === "Autres").some((x) => String(x[1]).includes("2 associé(s)"))).toBe(true);
    expect(l.find((x) => x[0] === "TOTAL")?.[4]).toBe(1_000_000);
    expect(l.some((x) => x[0] === "ETAT ANNEXE - Autres associés")).toBe(true);
    expect(l.find((x) => x[0] === "Cabinet comptable ou centre de gestion agréé")?.[1]).toBe("Cabinet Témoin");
    expect(manquantsDeclaration(client, f, "DFE")).toEqual([]);
  });
  it("DFC : cessation, motif et impôts dus cochés", () => {
    const l = lignes(classeurDeclarationCI("DFC", client, f, cabinet));
    expect(l.find((x) => x[0] === "Date de la cessation d'activité")?.[1]).toBe("30/11/2026");
    expect(l.find((x) => x[0] === "Dissolution")?.[1]).toBe("X");
    expect(l.find((x) => x[0] === "TVA")?.[1]).toBe("X");
  });
  it("champs manquants signalés", () => {
    expect(manquantsDeclaration({ ...client, ncc: "" }, ficheJuridiqueSchema.parse({}), "DFC")).toEqual(expect.arrayContaining(["N° de compte contribuable", "dirigeant", "capital social", "associés", "date de cessation ou de cession"]));
  });
});

describe("autres pays : modèle provisoire", () => {
  const f = ficheJuridiqueSchema.parse({ dirigeant: { nom: "Diop" }, obligations: ["TVA"] });
  it("Sénégal : en-tête DGID, NINEA, régime en clair, mention provisoire", () => {
    const l = lignes(classeurDeclarationCI("DFE", { ...client, ncc: "00451234" }, f, cabinet, "SN"));
    expect(String(l[0][0])).toContain("REPUBLIQUE DU SENEGAL");
    expect(String(l[2][0])).toContain("MODELE PROVISOIRE");
    expect(l.find((x) => x[0] === "NINEA")?.[1]).toBe("00451234");
    expect(l.find((x) => x[0] === "Régime d'imposition")?.[1]).toBe("Réel normal");
    expect(l.find((x) => x[0] === "TVA")?.[1]).toBe("X");
  });
  it("Togo : OTR et NIF ; pays inconnu : en-tête générique", () => {
    expect(String(lignes(classeurDeclarationCI("DFC", client, f, cabinet, "TG"))[0][0])).toContain("OFFICE TOGOLAIS DES RECETTES");
    expect(String(lignes(classeurDeclarationCI("DFC", client, f, cabinet, "CM"))[0][0])).toContain("ADMINISTRATION FISCALE");
    expect(manquantsDeclaration({ ...client, ncc: "" }, f, "DFE", "BJ")).toContain("IFU (identifiant fiscal)");
  });
  it("Côte d'Ivoire : pas de mention provisoire", () => {
    expect(lignes(classeurDeclarationCI("DFE", client, f, cabinet, "CI")).some((x) => String(x[0]).includes("PROVISOIRE"))).toBe(false);
  });
});
