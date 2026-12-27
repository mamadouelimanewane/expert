import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { etapesDemarrage, lireInvitations, preferencesEmails, sectionsParRoleCabinet, sectionsValides, sectionsVisibles, SECTION_TOUJOURS_VISIBLE, veutEmail } from "@/lib/cabinet/espace";
import { SECTIONS_PAR_ROLE } from "@/lib/menu-role";

describe("menu du cabinet", () => {
  it("ne garde que des sections connues et jamais la section Plateforme", () => {
    expect(sectionsValides(["AGENTS IA", "inconnue", SECTION_TOUJOURS_VISIBLE, "AGENTS IA"])).toEqual(["AGENTS IA"]);
    expect(sectionsValides("x")).toEqual([]);
  });
  it("masque pour tous sauf la section active et Plateforme", () => {
    const toutes = ["AGENTS IA", "CONSEIL & STRATÉGIE", SECTION_TOUJOURS_VISIBLE];
    expect(sectionsVisibles(toutes, ["AGENTS IA", "CONSEIL & STRATÉGIE"])).toEqual([SECTION_TOUJOURS_VISIBLE]);
    expect(sectionsVisibles(toutes, ["AGENTS IA"], "AGENTS IA")).toEqual(toutes);
  });
  it("menu par rôle : choix du cabinet, sinon valeurs par défaut", () => {
    expect(sectionsParRoleCabinet(null).ASSISTANT).toEqual(SECTIONS_PAR_ROLE.ASSISTANT);
    expect(sectionsParRoleCabinet({ ASSISTANT: ["AGENTS IA", "faux"] }).ASSISTANT).toEqual(["AGENTS IA"]);
  });
  it("la barre latérale applique le menu du cabinet", () => {
    expect(readFileSync("src/components/layout/Sidebar.tsx", "utf8")).toContain("/api/cabinet/espace?menu=1");
  });
});

describe("préférences d'e-mails", () => {
  it("tout est accepté par défaut, seul un refus explicite coupe", () => {
    expect(preferencesEmails(null)).toEqual({ assistance: true, abonnement: true, securite: true });
    expect(veutEmail({ assistance: false }, "assistance")).toBe(false);
    expect(veutEmail({ assistance: false }, "abonnement")).toBe(true);
  });
  it("respectées par l'assistance et les e-mails d'abonnement", () => {
    expect(readFileSync("src/lib/support/tickets.ts", "utf8")).toContain('veutEmail(u.preferencesEmails, "assistance")');
    expect(readFileSync("src/lib/saas/notifications.ts", "utf8")).toContain('"abonnement"');
  });
});

describe("mise en route", () => {
  it("liste ce qui reste à faire", () => {
    const e = etapesDemarrage({ identiteComplete: true, adminAvec2fa: false, collegues: 0, dossiers: 2, ecritures: 0, iaReglee: false, offrePayante: false, essai: true });
    expect(e.filter((x) => !x.fait).map((x) => x.id)).toEqual(["2fa", "equipe", "reprise", "ia", "offre"]);
  });
});

describe("invitations en lot", () => {
  it("lit les lignes, ignore l'en-tête, signale les erreurs", () => {
    const r = lireInvitations("Prénom;Nom;Email;Rôle\nAwa ; Diop ; awa@cab.sn ; expert\nMoussa,Fall,m.fall@cab.sn\nX;Y;pas-un-email\nA;B;awa@cab.sn;assistant\nC;D;c@cab.sn;stagiaire");
    expect(r.lignes).toEqual([
      { firstName: "Awa", lastName: "Diop", email: "awa@cab.sn", role: "EXPERT" },
      { firstName: "Moussa", lastName: "Fall", email: "m.fall@cab.sn", role: "COLLABORATOR" },
    ]);
    expect(r.erreurs).toHaveLength(3);
  });
});

describe("mot de passe et équipe", () => {
  it("l'ancien mot de passe est exigé et les sessions sont fermées", () => {
    const s = readFileSync("src/app/api/compte/mot-de-passe/route.ts", "utf8");
    expect(s).toContain("bcrypt.compare(actuel, u.password)");
    expect(s).toContain("sessionsRevoqueesLe: maintenant");
    expect(s).toContain("controlerMotDePasse(nouveau");
  });
  it("les actions d'équipe restent dans le cabinet de l'administrateur", () => {
    const s = readFileSync("src/app/api/cabinet/equipe/route.ts", "utf8");
    expect(s).toContain('requireStaff(["ADMIN"])');
    expect(s.match(/cabinetId/g)!.length).toBeGreaterThan(8);
    expect(readFileSync("src/app/api/cabinet/journal/route.ts", "utf8")).toContain("{ cabinetId: session.cabinetId }");
  });
});
