import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prismaSystem: {}, prisma: {}, default: {} }));
import { readFileSync } from "node:fs";
import { cabinetDuDocument, chiffrerTampon, cleSauvegarde, dechiffrerTampon, ecartsVerification, etatSauvegardes, finConservation, typeAutomatique, collectionSauvegardee } from "@/lib/plateforme/sauvegarde";
import { entreeIpValide, ipAutorisee } from "@/lib/securite/ip";
import { empreinteLigne, ORIGINE_CHAINE, verifierChaine } from "@/lib/securite/journal-operateur";
import { codeParrainageValide, etapeCabinet, etapeSequenceDue, jetonDesinscription, lireJetonDesinscription, masquer, nouveauCodeParrainage, opportunite, remplirVariables, risqueDepart, scoreEssai, type MesuresCabinet } from "@/lib/commercial/pilotage";

const J = 86_400_000;

describe("sauvegardes", () => {
  it("chiffre et relit ; une clé ou un octet différent est refusé", () => {
    const k = cleSauvegarde({ BACKUP_ENCRYPTION_KEY: "secret-test" })!;
    expect(k.origine).toBe("dediee");
    const { iv, tag, donnees } = chiffrerTampon(k.cle, Buffer.from("ligne 1\nligne 2"));
    expect(dechiffrerTampon(k.cle, iv, tag, donnees).toString()).toBe("ligne 1\nligne 2");
    const autre = cleSauvegarde({ BACKUP_ENCRYPTION_KEY: "autre" })!;
    expect(() => dechiffrerTampon(autre.cle, iv, tag, donnees)).toThrow();
    const altere = Buffer.from(donnees); altere[0] ^= 1;
    expect(() => dechiffrerTampon(k.cle, iv, tag, altere)).toThrow();
  });
  it("clé dérivée du secret de session à défaut, aucune sans secret", () => {
    expect(cleSauvegarde({ NEXTAUTH_SECRET: "x" })?.origine).toBe("derivee");
    expect(cleSauvegarde({})).toBeNull();
  });
  it("conservation : 30 jours, un an pour celle du 1er du mois", () => {
    expect(typeAutomatique(new Date("2027-03-01T02:00:00Z"))).toBe("MENSUELLE");
    expect(typeAutomatique(new Date("2027-03-02T02:00:00Z"))).toBe("QUOTIDIENNE");
    const d = new Date("2027-03-02T00:00:00Z");
    expect((finConservation("QUOTIDIENNE", d).getTime() - d.getTime()) / J).toBe(30);
    expect((finConservation("MENSUELLE", d).getTime() - d.getTime()) / J).toBe(365);
  });
  it("vérification et état", () => {
    expect(ecartsVerification({ documents: 3, sha256: "a" }, { documents: 3, sha256: "a" })).toEqual([]);
    expect(ecartsVerification({ documents: 3, sha256: "a" }, { documents: 2, sha256: "b" })).toHaveLength(2);
    const m = new Date("2027-01-02T12:00:00Z");
    expect(etatSauvegardes(new Date("2027-01-02T02:00:00Z"), m).niveau).toBe("ok");
    expect(etatSauvegardes(new Date("2026-12-31T02:00:00Z"), m).niveau).toBe("retard");
    expect(etatSauvegardes(null, m).niveau).toBe("aucune");
    expect(collectionSauvegardee("system.views")).toBe(false);
    expect(collectionSauvegardee("Client")).toBe(true);
  });
  it("rattache un document brut à son cabinet", () => {
    expect(cabinetDuDocument({ cabinetId: { toHexString: () => "abc" } })).toBe("abc");
    expect(cabinetDuDocument({ cabinetId: "def" })).toBe("def");
    expect(cabinetDuDocument({})).toBeNull();
  });
});

describe("adresses IP autorisées", () => {
  it("liste vide : tout passe ; adresses et plages", () => {
    expect(ipAutorisee([], "1.2.3.4")).toBe(true);
    expect(ipAutorisee(["196.207.10.0/24"], "196.207.10.55")).toBe(true);
    expect(ipAutorisee(["196.207.10.0/24"], "196.207.11.1")).toBe(false);
    expect(ipAutorisee(["41.82.1.2"], "::ffff:41.82.1.2")).toBe(true);
    expect(ipAutorisee(["41.82.1.2"], null)).toBe(false);
    expect(entreeIpValide("10.0.0.0/33")).toBe(false);
    expect(entreeIpValide("2001:db8::1")).toBe(true);
    expect(entreeIpValide("abc")).toBe(false);
  });
  it("vérifiée à la connexion et à chaque requête cloisonnée", () => {
    expect(readFileSync("src/lib/auth.ts", "utf8")).toContain("ipAutorisee(");
    expect(readFileSync("src/lib/prisma.ts", "utf8")).toContain("ipAutorisee(");
    expect(readFileSync("src/lib/prisma.ts", "utf8")).toContain("sessionsRevoqueesLe");
  });
});

describe("journal opérateur chaîné", () => {
  const l = (i: number) => ({ createdAt: new Date(2027, 0, 1, 0, i), operateur: "op@x.sn", action: `A${i}`, cabinetCible: null, details: `d${i}` });
  const chaine = () => { let p = ORIGINE_CHAINE; return [0, 1, 2].map((i) => { const x = l(i); const h = empreinteLigne(p, x); const r = { ...x, hashPrecedent: p, hash: h }; p = h; return r; }); };
  it("intacte, puis rompue par une modification ou une suppression", () => {
    expect(verifierChaine(chaine()).ok).toBe(true);
    const modifiee = chaine(); modifiee[1].details = "falsifié";
    expect(verifierChaine(modifiee)).toEqual({ ok: false, rupture: 1 });
    const trouee = chaine(); trouee.splice(1, 1);
    expect(verifierChaine(trouee).rupture).toBe(1);
  });
});

const base: MesuresCabinet = { statut: "TRIAL", offre: "PRO", essai: true, payant: false, utilisateurs: 1, limiteUtilisateurs: 5, dossiers: 0, limiteDossiers: 100000, joursDepuisConnexion: null, ecritures: 0, ecritures30: 0, ecrituresPrec30: 0, bulletins: 0, documents: 0, joursAvantFinEssai: 20 };

describe("pilotage commercial", () => {
  it("score d'essai", () => {
    expect(scoreEssai(base)).toMatchObject({ score: 0, niveau: "froid" });
    const actif = { ...base, joursDepuisConnexion: 1, dossiers: 4, ecritures: 40, utilisateurs: 2, documents: 3 };
    expect(scoreEssai(actif)).toMatchObject({ score: 100, niveau: "chaud", manques: [] });
  });
  it("risque de départ et étape", () => {
    const client = { ...base, statut: "ACTIVE", essai: false, payant: true, joursDepuisConnexion: 2, ecritures30: 50, ecrituresPrec30: 60, utilisateurs: 3, joursAvantFinEssai: null };
    expect(risqueDepart(client).niveau).toBe("faible");
    expect(etapeCabinet(client)).toBe("PAYANT");
    const enBaisse = { ...client, statut: "PAST_DUE", joursDepuisConnexion: 20, ecritures30: 5 };
    expect(risqueDepart(enBaisse).niveau).toBe("eleve");
    expect(etapeCabinet(enBaisse)).toBe("A_RISQUE");
    expect(etapeCabinet({ ...client, statut: "CANCELLED" })).toBe("PERDU");
    expect(etapeCabinet({ ...base, joursAvantFinEssai: 5 })).toBe("A_RISQUE");
  });
  it("opportunités", () => {
    const gratuit = { ...base, statut: "ACTIVE", offre: "GRATUIT" as const, essai: false, utilisateurs: 1, limiteUtilisateurs: 1, dossiers: 3, limiteDossiers: 3 };
    expect(opportunite(gratuit)).toContain("plafond");
    expect(opportunite({ ...gratuit, dossiers: 1 })).toBeNull();
  });
  it("désinscription signée et variables", () => {
    const t = jetonDesinscription("cabinet", "507f1f77bcf86cd799439011", "cle");
    expect(lireJetonDesinscription(t, "cle")).toEqual({ type: "cabinet", id: "507f1f77bcf86cd799439011" });
    expect(lireJetonDesinscription(t, "autre")).toBeNull();
    expect(lireJetonDesinscription(t.replace(/.$/, (c) => (c === "A" ? "B" : "A")), "cle")).toBeNull();
    expect(remplirVariables("Bonjour {{prenom}} ({{ cabinet }})", { prenom: "Awa", cabinet: "Diop & Associés" })).toBe("Bonjour Awa (Diop & Associés)");
    expect(masquer("awa@cabinet.sn")).toBe("a***@cabinet.sn");
  });
  it("séquence d'accueil : une étape à la fois, au bon moment", () => {
    const cree = new Date("2027-01-01T08:00:00Z");
    expect(etapeSequenceDue(cree, null, 0, new Date("2027-01-01T20:00:00Z"))).toBeNull();
    expect(etapeSequenceDue(cree, null, 0, new Date("2027-01-02T09:00:00Z"))?.etape).toBe(1);
    expect(etapeSequenceDue(cree, null, 1, new Date("2027-01-04T09:00:00Z"))?.etape).toBe(2);
    expect(etapeSequenceDue(cree, new Date("2027-01-31T08:00:00Z"), 3, new Date("2027-01-29T09:00:00Z"))?.etape).toBe(4);
    expect(etapeSequenceDue(cree, null, 4, new Date("2027-01-08T09:00:00Z"))).toBeNull();
  });
  it("codes de parrainage", () => {
    const c = nouveauCodeParrainage();
    expect(codeParrainageValide(c)).toBe(true);
    expect(codeParrainageValide("ABCD10O1")).toBe(false);
  });
  it("aucun message commercial ne part sans action d'un opérateur, hors séquence activée", () => {
    const s = readFileSync("src/lib/commercial/sequences-serveur.ts", "utf8");
    expect(s).toContain("if (!(await sequenceActive())) return");
    expect(readFileSync("src/lib/commercial/pilotage-serveur.ts", "utf8")).toContain("piedDesinscription(lien)");
  });
});
