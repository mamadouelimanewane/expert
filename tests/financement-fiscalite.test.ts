import { describe, expect, it } from "vitest";
import { alertesPourPortefeuille, joursAvantEcheance, MESURES_LOI_FINANCES, soumisCertification, type ProfilFiscal } from "@/lib/fiscalite/alertes-loi-finances";
import { guichetsPour, GUICHETS, syntheseDemandes } from "@/lib/financement/guichets";
import { analyserRapportBic, etapeBic } from "@/lib/financement/bic";
import { analyserCreances, calculerCession, ecrituresCession, equilibree, rappelsContrat } from "@/lib/financement/affacturage";
import { evaluerCodeInvestissements, PIECES_AGREMENT, type ReponsesCodeInvestissements } from "@/lib/fiscalite/code-investissements-sn";
import { avancementVisa, obstaclesVisa, PROGRAMME_VISA } from "@/lib/fiscalite/visa-ci";
import { evaluerDiagnostic, preRemplir, QUESTIONS_DIAGNOSTIC } from "@/lib/financement/pret-investisseur";
import { ajouterAuJournal, empreinteJeton, etatLien, ipMasquee, jetonBienForme, nouveauJeton } from "@/lib/financement/salle-donnees";

const base: ProfilFiscal = { id: "1", nom: "X", pays: "SN", type: "ENTREPRISE" };

describe("alertes de loi de finances", () => {
  it("cible le statut EFE déclaré au Sénégal", () => {
    const a = alertesPourPortefeuille([{ ...base, regimeParticulier: { nature: "Entreprise franche d'exportation" } }]);
    expect(a.find((x) => x.mesureId === "SN-EFE-2026")?.niveau).toBe("CERTAIN");
  });
  it("ne cible pas l'EFE hors Sénégal", () => {
    const a = alertesPourPortefeuille([{ ...base, pays: "CI", regimeParticulier: { nature: "EFE" } }]);
    expect(a.some((x) => x.mesureId === "SN-EFE-2026")).toBe(false);
  });
  it("cible les provendiers ivoiriens (TVA) et les éleveurs à vérifier", () => {
    const a = alertesPourPortefeuille([{ ...base, id: "p", pays: "CI", secteur: "Fabrication de provende" }, { ...base, id: "e", pays: "CI", secteur: "Élevage avicole" }]);
    const t = a.filter((x) => x.mesureId === "CI-TVA-ALIMENTS-BETAIL-2026");
    expect(t.find((x) => x.clientId === "p")?.niveau).toBe("CERTAIN");
    expect(t.find((x) => x.clientId === "e")?.niveau).toBe("A_VERIFIER");
  });
  it("visa : SARL au réel normal sans CAC, pas la SA", () => {
    const a = alertesPourPortefeuille([{ ...base, id: "sarl", pays: "CI", formeJuridique: "SARL", fiscalRegime: "REEL_NORMAL" }, { ...base, id: "sa", pays: "CI", formeJuridique: "SA", fiscalRegime: "REEL_NORMAL" }]);
    const v = a.filter((x) => x.mesureId === "CI-VISA-ETATS-FINANCIERS");
    expect(v.map((x) => x.clientId)).toEqual(["sarl"]);
    expect(soumisCertification({ formeJuridique: "SARL", cacExterne: "Cabinet Y" })).toBe(true);
  });
  it("exclut le négoce du Code des investissements", () => {
    const a = alertesPourPortefeuille([{ ...base, secteur: "Négoce de riz" }, { ...base, id: "2", secteur: "Agro-industrie" }]);
    expect(a.filter((x) => x.mesureId === "SN-CODE-INVESTISSEMENTS-2025").map((x) => x.clientId)).toEqual(["2"]);
  });
  it("calcule les jours avant échéance", () => {
    const m = MESURES_LOI_FINANCES.find((x) => x.id === "SN-EFE-2026")!;
    expect(joursAvantEcheance(m, new Date("2026-12-29T19:00:00Z"))).toBe(2);
    expect(joursAvantEcheance({}, new Date())).toBeNull();
  });
  it("chaque mesure cite au moins une source https", () => {
    for (const m of MESURES_LOI_FINANCES) expect(m.sources.every((s) => s.url.startsWith("https://"))).toBe(true);
  });
});

describe("guichets de financement", () => {
  it("propose AFAWA en tête pour une dirigeante ivoirienne qui cherche un investissement", () => {
    const r = guichetsPour({ pays: "CI", besoins: ["INVESTISSEMENT"], dirigeeParFemme: true });
    expect(r.slice(0, 4).some((c) => c.guichet.code === "BAD-BRIDGE-CI" || c.guichet.code === "AFAWA-G4G")).toBe(true);
    expect(r.every((c) => c.guichet.pays.includes("CI") || c.guichet.pays.includes("REGION"))).toBe(true);
  });
  it("filtre par besoin : créances → affacturage", () => {
    const r = guichetsPour({ pays: "SN", besoins: ["CREANCES"] });
    expect(r.map((c) => c.guichet.code)).toContain("AFFACTURAGE-SN");
    expect(r.every((c) => c.guichet.besoins.includes("CREANCES"))).toBe(true);
  });
  it("chaque guichet a une source et un code unique", () => {
    expect(new Set(GUICHETS.map((g) => g.code)).size).toBe(GUICHETS.length);
    expect(GUICHETS.every((g) => /^https:\/\//.test(g.source))).toBe(true);
  });
  it("synthétise un portefeuille de demandes", () => {
    const s = syntheseDemandes([
      { statut: "DEPOSEE", montant: 10, prochaineRelance: "2026-01-01" },
      { statut: "ACCORDEE", montant: 20, montantAccorde: 15 },
      { statut: "REFUSEE", montant: 5 },
    ], new Date("2026-06-01"));
    expect(s).toMatchObject({ enCours: 1, montantEnCours: 10, accordees: 1, montantAccorde: 15, tauxAccord: 50, relancesDues: 1 });
  });
});

describe("rapport BIC", () => {
  it("défavorable en cas de contentieux", () => {
    expect(analyserRapportBic({ encoursDeclare: 0, nombreEtablissements: 1, incidentsPaiement: 0, retards90Jours: 0, contentieux: true }).niveau).toBe("DEFAVORABLE");
  });
  it("signale un écart d'encours avec la comptabilité", () => {
    const a = analyserRapportBic({ encoursDeclare: 20_000_000, nombreEtablissements: 2, incidentsPaiement: 0, retards90Jours: 0, contentieux: false }, 10_000_000);
    expect(a.niveau).toBe("A_EXPLIQUER");
    expect(a.ecartEncours).toBe(10_000_000);
  });
  it("favorable sans incident et concordant", () => {
    const a = analyserRapportBic({ encoursDeclare: 10_000_000, nombreEtablissements: 1, incidentsPaiement: 0, retards90Jours: 0, contentieux: false }, 10_200_000);
    expect(a.niveau).toBe("FAVORABLE");
    expect(etapeBic({ consentement: { le: "2026-01-01", signataire: "A" }, analyse: a })).toBe("ANALYSE");
    expect(etapeBic(null)).toBeNull();
  });
});

describe("affacturage", () => {
  const maintenant = new Date("2026-06-30T00:00:00Z");
  const tiers = [
    { id: "a", nom: "Client A", ninea: "123", delaiPaiementJours: 30 },
    { id: "b", nom: "Filiale B", ninea: "456", societeLieeId: "x", delaiPaiementJours: 30 },
    { id: "c", nom: "Client C", ninea: "", delaiPaiementJours: 30 },
  ];
  const l = (tiersId: string, piece: string, debit: number, credit: number, date: string, echeance?: string) => ({ tiersId, piece, debit, credit, date: new Date(date), echeance: echeance ? new Date(echeance) : null });
  it("regroupe par pièce et applique les critères", () => {
    const r = analyserCreances([
      l("a", "F1", 1_000_000, 0, "2026-06-01", "2026-07-31"),
      l("a", "F2", 500_000, 0, "2026-03-01", "2026-04-01"),
      l("a", "F3", 800_000, 0, "2026-06-10"), l("a", "F3", 0, 800_000, "2026-06-20"),
      l("b", "F4", 900_000, 0, "2026-06-15"),
      l("c", "F5", 700_000, 0, "2026-06-15"),
    ], tiers, maintenant);
    const parPiece = Object.fromEntries(r.factures.map((f) => [f.piece, f]));
    expect(parPiece.F1.cessible).toBe(true);
    expect(parPiece.F2.cessible).toBe(false);
    expect(parPiece.F3).toBeUndefined();
    expect(parPiece.F4.motifs.join()).toMatch(/intragroupe/);
    expect(parPiece.F5.motifs.join()).toMatch(/identifiant fiscal/);
    expect(r.synthese.cessible).toBe(1_000_000);
  });
  it("impute un règlement sans référence sur la facture la plus ancienne", () => {
    const r = analyserCreances([
      l("a", "F10", 1_000_000, 0, "2026-06-01", "2026-07-31"),
      l("a", "F11", 2_000_000, 0, "2026-06-15", "2026-08-15"),
      l("a", "VIR-77", 0, 1_000_000, "2026-06-20"),
    ], tiers, maintenant);
    expect(r.factures.map((f) => f.piece)).toEqual(["F11"]);
  });
  it("écritures équilibrées avec et sans recours", () => {
    const k = { tauxAvance: 80, commissionPct: 1.5, tauxFinancement: 12, retenuePct: 10, recours: "SANS_RECOURS" as const };
    const c = calculerCession(1_000_000, 60, k);
    expect(c).toMatchObject({ avanceBrute: 800_000, commission: 15_000, fraisFinancement: 16_000, retenue: 100_000, verse: 769_000, solde: 100_000 });
    expect(equilibree(ecrituresCession(c, k, "F1", undefined, 18))).toBe(true);
    expect(equilibree(ecrituresCession(c, { recours: "AVEC_RECOURS" }, "F1"))).toBe(true);
    expect(ecrituresCession(c, { recours: "AVEC_RECOURS" }, "F1").some((x) => x.compte === "411100")).toBe(false);
  });
  it("rappelle l'inscription au RCCM et le plafond", () => {
    expect(rappelsContrat({ inscriptionRccm: "A_FAIRE", plafond: 100 }, 200)).toHaveLength(2);
    expect(rappelsContrat({ inscriptionRccm: "FAITE", plafond: 0 }, 200)).toHaveLength(0);
  });
});

describe("Code des investissements (Sénégal)", () => {
  const r: ReponsesCodeInvestissements = { montantProgramme: 500_000_000, activite: "Usine", negoce: false, localisation: "AUTRE_REGION", nature: "CREATION", emploisPrevus: 20, acquisitionsLocales: 100_000_000, importations: 200_000_000, engagementsSocialementResponsables: true, projetStrategique: false, investissementCommence: false, piecesDisponibles: PIECES_AGREMENT.map((p) => p.cle) };
  it("incomplet sans les faits de base", () => {
    expect(evaluerCodeInvestissements({ ...r, activite: "" }, 1).statut).toBe("INCOMPLET");
  });
  it("à examiner tant que le seuil n'est pas saisi", () => {
    const e = evaluerCodeInvestissements(r, null);
    expect(e.statut).toBe("A_EXAMINER");
    expect(e.points.some((p) => /seuil/i.test(p.texte))).toBe(true);
  });
  it("à déposer quand tout est réuni", () => {
    const e = evaluerCodeInvestissements(r, 100_000_000);
    expect(e.statut).toBe("A_DEPOSER");
    expect(e.regimes.join()).toMatch(/socialement responsable/);
  });
  it("peu probable pour le négoce ou sous le seuil", () => {
    expect(evaluerCodeInvestissements({ ...r, negoce: true }, 1).statut).toBe("PEU_PROBABLE");
    expect(evaluerCodeInvestissements(r, 1_000_000_000).statut).toBe("PEU_PROBABLE");
  });
});

describe("visa des états financiers", () => {
  it("bloque le visa tant que le programme n'est pas terminé", () => {
    expect(avancementVisa({}, []).peutViser).toBe(false);
    expect(obstaclesVisa({}, [])[0]).toMatch(/restent à faire/);
  });
  it("autorise le visa quand tout est fait sans anomalie ni point bloquant", () => {
    const c = Object.fromEntries(PROGRAMME_VISA.map((p) => [p.cle, { etat: "OK" as const }]));
    expect(avancementVisa(c, [{ id: "1", texte: "x", gravite: "MINEUR", resolu: false }]).peutViser).toBe(true);
    expect(avancementVisa(c, [{ id: "1", texte: "x", gravite: "BLOQUANT", resolu: false }]).peutViser).toBe(false);
  });
});

describe("diagnostic investisseur", () => {
  it("score 100 quand tout est acquis", () => {
    const d = evaluerDiagnostic(Object.fromEntries(QUESTIONS_DIAGNOSTIC.map((q) => [q.cle, "OUI" as const])));
    expect(d.score).toBe(100);
    expect(d.niveau).toBe("PRET");
    expect(d.priorites).toHaveLength(0);
  });
  it("priorise les points lourds manquants", () => {
    const d = evaluerDiagnostic({});
    expect(d.score).toBe(0);
    expect(d.priorites[0].cle).toMatch(/COMPTES_3ANS|COMPTES_ASSURES|BUSINESS_PLAN/);
  });
  it("pré-remplit depuis la fiche client", () => {
    expect(preRemplir({ formeJuridique: "SARL", cacExterne: "X" })).toEqual({ FORME_SA: "NON", COMPTES_ASSURES: "OUI" });
  });
});

describe("salle de données", () => {
  it("jetons et empreintes", () => {
    const { jeton, empreinte } = nouveauJeton();
    expect(jetonBienForme(jeton)).toBe(true);
    expect(empreinteJeton(jeton)).toBe(empreinte);
    expect(empreinte).not.toBe(jeton);
    expect(jetonBienForme("abc")).toBe(false);
  });
  it("état des liens", () => {
    const m = new Date("2026-06-01");
    expect(etatLien({ expireLe: "2026-07-01" }, m)).toBe("ACTIF");
    expect(etatLien({ expireLe: "2026-05-01" }, m)).toBe("EXPIRE");
    expect(etatLien({ expireLe: "2026-07-01", revoqueLe: "2026-05-15" }, m)).toBe("REVOQUE");
  });
  it("journal plafonné et IP masquée", () => {
    let j: unknown = [];
    for (let i = 0; i < 250; i++) j = ajouterAuJournal(j, { le: String(i), action: "OUVERTURE" });
    expect((j as unknown[]).length).toBe(200);
    expect(ipMasquee("41.82.10.7")).toBe("41.82.10.x");
    expect(ipMasquee(null)).toBeUndefined();
  });
});
