import { describe, expect, it } from "vitest";
import { normaliserAnalyse, prioriteCourrier, rapprocherClient } from "@/lib/secretariat/courrier";
import { lienWhatsApp, telephoneInternational, trierAppels } from "@/lib/secretariat/appels";
import { creneauLibresTest } from "./secretariat-aide";
import { creneauValide } from "@/lib/secretariat/rdv";
import { MODELES_FOURNIS, remplirModele } from "@/lib/secretariat/modeles";
import { etatAccueil } from "@/lib/secretariat/accueil";
import { composerPoint } from "@/lib/secretariat/point-du-matin";
import { joursOuvresDans, tableauCharge } from "@/lib/secretariat/charge";
import { categorieDocument, finConservation } from "@/lib/secretariat/conservation";
import { normaliserCompteRendu, texteCompteRendu } from "@/lib/secretariat/compte-rendu";
import { preparerControle } from "@/lib/secretariat/controle-fiscal";

describe("courrier", () => {
  it("priorité relevée par l'échéance", () => {
    const m = new Date("2027-01-10T00:00:00Z");
    expect(prioriteCourrier("FACTURE", new Date("2027-01-12T00:00:00Z"), m)).toBe("URGENTE");
    expect(prioriteCourrier("FACTURE", new Date("2027-01-18T00:00:00Z"), m)).toBe("HAUTE");
    expect(prioriteCourrier("AVIS_VERIFICATION", null, m)).toBe("URGENTE");
  });
  it("rapproche par identifiant puis par nom", () => {
    const clients = [{ id: "a", nom: "SARL Diallo & Fils", identifiants: ["005123456"] }, { id: "b", nom: "Boulangerie du Plateau", identifiants: [] }];
    expect(rapprocherClient("NINEA : 005 123 456", clients)?.clientId).toBe("a");
    expect(rapprocherClient("Objet : Boulangerie du Plateau, avis", clients)?.clientId).toBe("b");
    expect(rapprocherClient("Société inconnue", clients)).toBeNull();
  });
  it("normalise la réponse de l'IA", () => {
    const a = normaliserAnalyse({ type: "INCONNU", echeance: "31/12/2027", montant: "12", confiance: "certaine" });
    expect(a).toMatchObject({ type: "AUTRE", echeance: null, montant: null, confiance: "faible" });
  });
});

describe("appels", () => {
  it("téléphone international", () => {
    expect(telephoneInternational("77 123 45 67", "SN")).toBe("221771234567");
    expect(telephoneInternational("+225 07 07 07 07 07", "CI")).toBe("2250707070707");
    expect(telephoneInternational("12", "SN")).toBeNull();
    expect(lienWhatsApp("221771234567", "Bonjour")).toBe("https://wa.me/221771234567?text=Bonjour");
  });
  it("tri : urgence puis rappel", () => {
    const l = trierAppels([
      { id: 1, priorite: "NORMALE", rappelerAvant: null, recuLe: "2027-01-01", statut: "A_RAPPELER" },
      { id: 2, priorite: "URGENTE", rappelerAvant: null, recuLe: "2027-01-02", statut: "A_RAPPELER" },
      { id: 3, priorite: "URGENTE", rappelerAvant: null, recuLe: "2027-01-01", statut: "CLOS" },
    ]);
    expect(l.map((x) => x.id)).toEqual([2, 1, 3]);
  });
});

describe("rendez-vous", () => {
  it("créneaux libres hors réunions et délai", () => {
    const libres = creneauLibresTest();
    expect(libres[0]).toBe("2027-01-05T09:00:00.000Z");
    expect(libres).not.toContain("2027-01-05T09:45:00.000Z");
    expect(creneauValide("2027-01-05T09:00:00Z", libres)).toBe(true);
  });
});

describe("modèles", () => {
  it("remplit les variables et liste ce qui reste à compléter", () => {
    const m = MODELES_FOURNIS.find((x) => x.cle === "ATTESTATION_SUIVI")!;
    const r = remplirModele(m.corps, { cabinet: { nom: "Cabinet X", adresse: "Dakar" }, client: { nom: "Diallo SARL", identifiant: "" }, expert: "A. Sow", date: new Date("2027-01-05T00:00:00Z") });
    expect(r.texte).toMatch(/Diallo SARL/);
    expect(r.manquantes).toContain("client.identifiant");
    expect(r.aCompleter).toContain("date de début de la mission");
  });
});

describe("accueil", () => {
  it("combine étapes manuelles et constatées", () => {
    const e = etatAccueil({ MANDATS: { faitLe: "2027-01-01" } }, { PORTAIL: true, LETTRE: true });
    expect(e.faites).toBe(3);
    expect(e.etapes.find((x) => x.cle === "PORTAIL")?.constatee).toBe(true);
    expect(e.suivante?.cle).toBe("FICHE");
  });
});

describe("point du matin", () => {
  it("urgents en tête, groupés par rubrique", () => {
    const p = composerPoint([{ rubrique: "APPELS", titre: "a", detail: "", lien: "/", urgence: 0 }, { rubrique: "COURRIER", titre: "b", detail: "", lien: "/", urgence: 2 }]);
    expect(p.urgents.map((x) => x.titre)).toEqual(["b"]);
    expect(p.parRubrique[0].rubrique).toBe("COURRIER");
  });
});

describe("charge", () => {
  it("détecte la surcharge et propose une réaffectation", () => {
    const m = new Date("2027-01-04T00:00:00Z");
    const t = tableauCharge({
      membres: [{ id: "a", nom: "Awa", heuresHebdo: 40, joursConge: 0 }, { id: "b", nom: "Bocar", heuresHebdo: 40, joursConge: 0 }],
      missions: [
        { id: "1", titre: "Bilan", client: "X", responsableId: "a", echeance: new Date("2027-01-20"), heuresPrevues: 120, heuresPassees: 0 },
        { id: "2", titre: "Liasse", client: "Y", responsableId: "a", echeance: new Date("2027-01-25"), heuresPrevues: 80, heuresPassees: 10 },
      ],
      semaines: 4, maintenant: m,
    });
    expect(t.lignes[0].taux).toBeGreaterThan(100);
    expect(t.propositions[0]).toMatchObject({ de: "Awa", vers: "Bocar" });
    expect(joursOuvresDans(new Date("2027-01-04"), new Date("2027-01-10"), m, new Date("2027-02-01"))).toBe(5);
  });
});

describe("conservation", () => {
  it("catégories et fin de conservation", () => {
    expect(categorieDocument(null, "Statuts mis à jour.pdf")).toBe("JURIDIQUE");
    expect(categorieDocument("INVOICE", "facture 12.pdf")).toBe("COMPTABLE");
    expect(finConservation(new Date("2017-06-01"), 10).toISOString().slice(0, 10)).toBe("2027-12-31");
  });
});

describe("compte rendu", () => {
  it("normalise et met en forme", () => {
    const cr = normaliserCompteRendu({ resume: "R", decisions: ["D1", 3], actions: [{ action: "Envoyer les relevés", responsable: "client", echeance: "2027-02-01" }, { action: "" }] });
    expect(cr.decisions).toEqual(["D1"]);
    expect(cr.actions).toHaveLength(1);
    expect(texteCompteRendu({ titre: "Point bilan", date: "05/01/2027", client: "X", cabinet: "C", cr })).toMatch(/avant le 01\/02\/2027/);
  });
});

describe("contrôle fiscal", () => {
  it("signale mois de TVA manquants et accusés absents", () => {
    const r = preparerControle({ debut: "2026-01", fin: "2026-03", assujettiTva: true, declarations: [
      { type: "TVA", period: "2026-01", status: "SUBMITTED", dueDate: new Date("2026-02-15"), submittedDate: new Date("2026-02-10"), reference: null, accuse: false },
      { type: "TVA", period: "2026-03", status: "SUBMITTED", dueDate: new Date("2026-04-15"), submittedDate: new Date("2026-04-20"), reference: "Q1", accuse: true },
    ] });
    const t = r.points.map((p) => p.texte).join(" | ");
    expect(t).toMatch(/2026-02/);
    expect(t).toMatch(/sans accusé/);
    expect(t).toMatch(/après l'échéance/);
  });
});
