import { generateKeyPairSync } from "node:crypto";
import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { accesSalle, configVisio, nouvelleSalle, salleValide } from "@/lib/visio/jitsi";

const moi = { id: "u1", nom: "Awa Ndiaye", email: "awa@cabinet.sn", moderateur: true };

describe("visio Jitsi", () => {
  it("salles imprévisibles et vérifiables", () => {
    const a = nouvelleSalle();
    expect(salleValide(a)).toBe(true);
    expect(a).not.toBe(nouvelleSalle());
    expect(salleValide("Cabinet360-../admin")).toBe(false);
  });

  it("serveur public par défaut : nouvel onglet, sans jeton", () => {
    expect(configVisio({})).toEqual({ mode: "PUBLIC", domaine: "meet.jit.si", integrable: false });
    const a = accesSalle("Cabinet360-" + "a".repeat(24), moi, {});
    expect(a.integrable).toBe(false);
    expect(a.jeton).toBeNull();
    expect(a.url).toMatch(/^https:\/\/meet\.jit\.si\/Cabinet360-a{24}#userInfo\.displayName=/);
  });

  it("JaaS : jeton RS256 signé, modérateur, intégrable", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const env = { JAAS_APP_ID: "vpaas-magic-cookie-x", JAAS_KID: "vpaas-magic-cookie-x/abc", JAAS_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n") };
    const a = accesSalle("Cabinet360-" + "b".repeat(24), { ...moi, moderateur: false }, env);
    expect(a.mode).toBe("JAAS");
    expect(a.salle).toBe("vpaas-magic-cookie-x/Cabinet360-" + "b".repeat(24));
    const charge = jwt.verify(a.jeton!, publicKey.export({ type: "spki", format: "pem" }).toString(), { algorithms: ["RS256"] }) as Record<string, any>;
    expect(charge.room).toBe("Cabinet360-" + "b".repeat(24));
    expect(charge.context.user.moderator).toBe("false");
    expect(jwt.decode(a.jeton!, { complete: true })!.header.kid).toBe("vpaas-magic-cookie-x/abc");
  });

  it("auto-hébergé : avec ou sans jetons", () => {
    expect(accesSalle("Cabinet360-" + "c".repeat(24), moi, { JITSI_DOMAIN: "https://visio.cabinet.sn/" }).url).toBe("https://visio.cabinet.sn/Cabinet360-" + "c".repeat(24));
    const a = accesSalle("Cabinet360-" + "c".repeat(24), moi, { JITSI_DOMAIN: "visio.cabinet.sn", JITSI_APP_ID: "c360", JITSI_APP_SECRET: "secret-de-test" });
    expect((jwt.verify(a.jeton!, "secret-de-test") as Record<string, unknown>).moderator).toBe(true);
  });
});

describe("clé privée JaaS collée dans Vercel", () => {
  it("reconstruit la clé quelle que soit la façon dont elle a été collée", async () => {
    const { normaliserClePrivee } = await import("@/lib/visio/jitsi");
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    for (const type of ["pkcs8", "pkcs1"] as const) {
      const pem = privateKey.export({ type, format: "pem" }).toString();
      const variantes = [pem, pem.replace(/\n/g, " "), pem.replace(/\n/g, "\\n"), `"${pem}"`, pem.replace(/\n/g, "\r\n")];
      for (const v of variantes) expect(() => jwt.sign({ a: 1 }, normaliserClePrivee(v), { algorithm: "RS256" })).not.toThrow();
    }
    const corpsSeul = privateKey.export({ type: "pkcs8", format: "pem" }).toString().split("\n").filter((l) => l && !l.startsWith("-----")).join("");
    expect(() => jwt.sign({ a: 1 }, normaliserClePrivee(corpsSeul), { algorithm: "RS256" })).not.toThrow();
  });
});
