import { describe, expect, it } from "vitest";
import { codeCorrect, construirePreuve, etatEffectif, hacherCode, masquerEmail, nomConcorde, nouveauCode, preuveIntacte } from "@/lib/signature/regles";
import { controleSoldes, empreintesLignes, estMT940, lireMT940, proposerEcritureBancaire } from "@/lib/banque/releve-bancaire";
import { HYPOTHESES_PAR_DEFAUT, baseDepuisEcritures, mensualite, projeter } from "@/lib/conseil/previsions";
import { issueReponse, relanceDue, soldeCompte } from "@/lib/audit/confirmations";
import { annexesRequises, balanceDepuisEcritures, controlerEtats, statutPreuve } from "@/lib/audit/controle-etats";
import { citationsUtilisees, rechercher } from "@/lib/fiscalite/recherche-sourcee";
import { adresseDe, categoriser, rattacherClient } from "@/lib/messagerie/tri-email";
import { planDonneAccesAgents } from "@/lib/agents/acces-regles";

describe("signature électronique", () => {
  it("vérifie le code sans le stocker en clair", () => {
    const code = nouveauCode();
    expect(code).toMatch(/^\d{6}$/);
    const h = hacherCode(code, "jeton");
    expect(h).not.toContain(code);
    expect(codeCorrect(code, h, "jeton")).toBe(true);
    expect(codeCorrect(code, h, "autre-jeton")).toBe(false);
    expect(codeCorrect("12345", h, "jeton")).toBe(false);
  });
  it("compare le nom saisi sans tenir compte des accents ni de l'ordre", () => {
    expect(nomConcorde("diop mamadou élimane", "Mamadou Elimane DIOP")).toBe(true);
    expect(nomConcorde("Mamadou", "Mamadou Diop")).toBe(false);
  });
  it("scelle le dossier de preuve et détecte une retouche", () => {
    const p = construirePreuve({ titre: "LM 2027", empreinteDocument: "a".repeat(64), nomAttendu: "A B", nomSaisi: "A B", email: "a@b.sn", horodatage: new Date("2026-12-18T10:00:00Z"), ip: "1.2.3.4", navigateur: "test", consentement: "ok" });
    expect(preuveIntacte(p)).toBe(true);
    expect(preuveIntacte({ ...p, ip: "5.6.7.8" })).toBe(false);
  });
  it("masque l'adresse et constate l'expiration", () => {
    expect(masquerEmail("mamadou@cabinet.sn")).toBe("ma*****@cabinet.sn");
    expect(etatEffectif({ statut: "ENVOYEE", expireAt: "2020-01-01" })).toBe("EXPIREE");
    expect(etatEffectif({ statut: "SIGNEE", expireAt: "2020-01-01" })).toBe("SIGNEE");
  });
});

const MT940 = `:20:STMT001
:25:SN012010100123456789
:28C:00001/001
:60F:C261130XOF1000000,00
:61:2612010112D250000,00NTRF//REF1
:86:PAIEMENT SENELEC FACTURE NOV
:61:2612020112C500000,00NTRF//REF2
:86:VIREMENT RECU CLIENT ALPHA
:61:2612030112D15000,00NCHG//REF3
:86:FRAIS TENUE DE COMPTE
:62F:C261203XOF1235000,00
-`;

describe("relevés bancaires", () => {
  it("lit un MT940 et contrôle les soldes", () => {
    expect(estMT940(MT940)).toBe(true);
    const r = lireMT940(MT940);
    expect(r.compte).toBe("SN012010100123456789");
    expect(r.lignes).toHaveLength(3);
    expect(r.lignes[0]).toMatchObject({ date: "2026-12-01", sens: "OUT", montant: 250000 });
    expect(r.lignes[1].sens).toBe("IN");
    expect(controleSoldes(r)).toEqual({ ok: true, ecart: 0 });
  });
  it("impute frais, encaissements et fournisseurs connus", () => {
    const r = lireMT940(MT940);
    const banque = { numero: "521100", intitule: "Banque CBAO" };
    expect(proposerEcritureBancaire(r.lignes[2], banque).debit.numero).toBe("631800");
    expect(proposerEcritureBancaire(r.lignes[1], banque).credit.numero).toBe("411100");
    expect(proposerEcritureBancaire(r.lignes[0], banque).debit.numero).toBe("605100");
  });
  it("donne des empreintes stables qui distinguent les lignes identiques", () => {
    const l = { date: "2026-12-01", libelle: "Retrait DAB", reference: "", sens: "OUT" as const, montant: 50000 };
    const e = empreintesLignes([l, l]);
    expect(e[0]).not.toBe(e[1]);
    expect(empreintesLignes([l, l])).toEqual(e);
  });
});

describe("prévisions à trois états", () => {
  const base = { ca: 120e6, achats: 60e6, externes: 18e6, impots: 2e6, personnel: 24e6, dotations: 3e6, financieres: 1e6, immobilisationsNettes: 20e6, stocks: 8e6, creancesClients: 15e6, tresorerie: 5e6, capitauxPropres: 25e6, emprunts: 10e6, dettesFournisseurs: 9e6 };
  it("équilibre le bilan chaque mois, avec embauches, investissement, emprunt et dividendes", () => {
    const r = projeter(base, { ...HYPOTHESES_PAR_DEFAUT, debut: "2027-01", duree: 36, embauches: [{ mois: 3, nombre: 2, salaireMensuel: 400000 }], investissements: [{ mois: 2, montant: 12e6, dureeAnnees: 5 }], emprunts: [{ mois: 2, montant: 10e6, tauxAnnuel: 9, dureeMois: 36 }], apports: [{ mois: 10, montant: 5e6 }], dividendes: [{ mois: 6, montant: 3e6 }] });
    expect(r.mois).toHaveLength(36);
    expect(r.mois.every((m) => m.equilibre)).toBe(true);
    expect(r.mois[0].mois).toBe("2027-01");
    expect(r.mois[35].mois).toBe("2029-12");
  });
  it("calcule une mensualité d'emprunt classique", () => {
    expect(Math.round(mensualite(10e6, 12, 12))).toBe(888488);
    expect(mensualite(1200, 0, 12)).toBe(100);
  });
  it("tire la base des écritures (12 mois de résultat, bilan cumulé)", () => {
    const b = baseDepuisEcritures([
      { date: "2026-03-01", montant: 1000, debitCompte: "521100", creditCompte: "701100" },
      { date: "2026-04-01", montant: 300, debitCompte: "601100", creditCompte: "401100" },
      { date: "2024-01-01", montant: 500, debitCompte: "521100", creditCompte: "101000" },
    ], "2026-12");
    expect(b.ca).toBe(1000); expect(b.achats).toBe(300); expect(b.tresorerie).toBe(1500); expect(b.capitauxPropres).toBe(500); expect(b.dettesFournisseurs).toBe(300);
  });
});

describe("audit : confirmations, états et pièces", () => {
  it("classe les réponses et planifie les relances", () => {
    expect(issueReponse(1000, 1000.4, false)).toBe("CONFIRMEE");
    expect(issueReponse(1000, 1200, false)).toBe("ECART");
    expect(issueReponse(1000, null, true)).toBe("ECART");
    expect(relanceDue({ statut: "ENVOYEE", envoyeeAt: "2026-12-01", derniereRelanceAt: null, relances: 0 }, new Date("2026-12-09"))).toBe(true);
    expect(relanceDue({ statut: "ENVOYEE", envoyeeAt: "2026-12-01", derniereRelanceAt: null, relances: 3 }, new Date("2026-12-20"))).toBe(false);
    expect(soldeCompte([{ date: "2026-12-31", montant: 100, debitCompte: "521100", creditCompte: "701" }, { date: "2027-01-02", montant: 50, debitCompte: "521100", creditCompte: "701" }], "521", "2026-12-31")).toBe(100);
  });
  it("repère les anomalies de la balance et les annexes requises", () => {
    const { soldes, totalDebit, totalCredit } = balanceDepuisEcritures([
      { date: "2026-06-01", montant: 1000, debitCompte: "471000", creditCompte: "521100" },
      { date: "2026-06-02", montant: 5000, debitCompte: "661100", creditCompte: "422100" },
    ], "2026-12-31");
    const c = controlerEtats(soldes, { totalDebit, totalCredit });
    expect(c.find((x) => x.id === "equilibre")?.ok).toBe(true);
    expect(c.find((x) => x.id === "attente")?.ok).toBe(false);
    expect(c.find((x) => x.id === "sens-521")?.ok).toBe(false);
    expect(c.find((x) => x.id === "social")?.ok).toBe(false);
    const a = annexesRequises(soldes);
    expect(a.find((x) => x.id === "personnel")?.requise).toBe(true);
    expect(a.find((x) => x.id === "stocks")?.requise).toBe(false);
  });
  it("rapproche pièce et écriture", () => {
    expect(statutPreuve(1000, 1000)).toBe("CONCORDANT");
    expect(statutPreuve(1000, 1180)).toBe("ECART");
    expect(statutPreuve(1000, null)).toBe("A_VERIFIER");
  });
});

describe("assistant fiscal sourcé et boîte d'équipe", () => {
  it("retrouve le passage pertinent, y compris par sigle", () => {
    const textes = [
      { id: "1", titre: "CGI", source: "CGI", reference: null, url: null, contenu: "Article 1\nL'impôt sur les sociétés est dû par les sociétés de capitaux.\n\n\n" + "x ".repeat(700) + "\n\nArticle 2\nLa taxe sur la valeur ajoutée est perçue au taux de 18 %." },
      { id: "2", titre: "Code du travail", source: "AUTRE", reference: null, url: null, contenu: "Le contrat de travail à durée déterminée ne peut excéder deux ans." },
    ];
    const p = rechercher(textes, "Quel est le taux de TVA ?");
    expect(p[0].texteId).toBe("1");
    expect(p[0].extrait).toContain("18 %");
    expect(citationsUtilisees("Le taux est 18 % [1][3]. Voir [9].", 3)).toEqual([1, 3]);
  });
  it("trie et rattache les e-mails", () => {
    expect(categoriser("Relevé bancaire novembre", "ci-joint").categorie).toBe("PIECES");
    expect(categoriser("Avis de vérification DGID", "urgent").urgence).toBe(true);
    expect(adresseDe("Awa Ndiaye <awa@societe.sn>")).toBe("awa@societe.sn");
    const clients = [{ id: "a", email: "dg@societe.sn" }, { id: "b", email: "x@gmail.com" }];
    expect(rattacherClient("awa@societe.sn", clients)).toEqual({ clientId: "a", par: "DOMAINE" });
    expect(rattacherClient("autre@gmail.com", clients).clientId).toBeNull();
  });
  it("réserve les agents au niveau Complet", () => {
    expect(planDonneAccesAgents("PREMIUM")).toBe(true);
    expect(planDonneAccesAgents("PRO")).toBe(false);
  });
});

import { ajouterRegle, avecConsignes } from "@/lib/ia/consignes";
import { cumulsAttestation } from "@/lib/payroll/espace-salarie";

describe("règles du cabinet et espace salarié", () => {
  it("ajoute une règle sans doublon et l'injecte dans le prompt", () => {
    const a = ajouterRegle(null, "Toujours vouvoyer le client.");
    expect(a).toBe("- Toujours vouvoyer le client.");
    expect(ajouterRegle(a, "toujours vouvoyer le client.")).toBe(a);
    expect(avecConsignes("SYS", a)).toContain("Règles permanentes du cabinet");
    expect(avecConsignes("SYS", null)).toBe("SYS");
  });
  it("cumule les 12 derniers bulletins pour le relevé de salaires", () => {
    const b = Array.from({ length: 14 }, (_, i) => ({ periode: `M${i + 1}`, brut: 200000, net: 150000, creeLe: `2026-${String(Math.min(i + 1, 12)).padStart(2, "0")}-0${(i % 9) + 1}` }));
    const c = cumulsAttestation(b);
    expect(c.nombre).toBe(12);
    expect(c.net).toBe(1_800_000);
    expect(c.netMoyen).toBe(150000);
  });
});
