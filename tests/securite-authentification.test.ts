import { describe, expect, it, beforeAll } from "vitest";
import { base32, deBase32, hotp, verifierTotp, totp, chiffrer, dechiffrer, nouveauxCodesSecours, empreinteCode, consommerCodeSecours, lienOtpauth } from "@/lib/securite/totp";
import { controlerMotDePasse, dureeVerrouMinutes, masquerAdresse, redirectionDoubleAuth, cleTentative } from "@/lib/securite/regles";

beforeAll(() => { process.env.NEXTAUTH_SECRET = "secret-de-test"; });

describe("TOTP (RFC 6238)", () => {
  // Vecteurs de la RFC 4226 (secret ASCII « 12345678901234567890 »).
  const secret = base32(Buffer.from("12345678901234567890"));
  it("reproduit les vecteurs HOTP officiels", () => {
    expect(["755224", "287082", "359152", "969429", "338314"]).toEqual([0, 1, 2, 3, 4].map((c) => hotp(secret, c)));
    expect(deBase32(secret).toString()).toBe("12345678901234567890");
  });
  it("reproduit le vecteur TOTP SHA-1 à 59 s (94287082 → 287082)", () => {
    expect(totp(secret, 59_000)).toBe("287082");
  });
  it("accepte un pas d'écart, refuse le rejeu et les codes mal formés", () => {
    const t = 1_700_000_000_000;
    const pas = verifierTotp(secret, totp(secret, t - 30_000), t);
    expect(pas).toBe(Math.floor(t / 30_000) - 1);
    expect(verifierTotp(secret, totp(secret, t), t, Math.floor(t / 30_000))).toBeNull();
    expect(verifierTotp(secret, totp(secret, t - 120_000), t)).toBeNull();
    expect(verifierTotp(secret, "12ab56", t)).toBeNull();
  });
  it("chiffre le secret et le relit", () => {
    const c = chiffrer("JBSWY3DPEHPK3PXP");
    expect(c).not.toContain("JBSWY3DP");
    expect(dechiffrer(c)).toBe("JBSWY3DPEHPK3PXP");
    expect(lienOtpauth("ABC", "a@b.sn")).toContain("otpauth://totp/Cabinet%20360%3Aa%40b.sn?secret=ABC");
  });
  it("consomme chaque code de secours une seule fois", () => {
    const codes = nouveauxCodesSecours();
    expect(new Set(codes).size).toBe(10);
    const emp = codes.map(empreinteCode);
    const reste = consommerCodeSecours(emp, codes[3].toLowerCase());
    expect(reste).toHaveLength(9);
    expect(consommerCodeSecours(reste!, codes[3])).toBeNull();
  });
});

describe("Politique d'authentification", () => {
  it("verrouille progressivement après 5 échecs, plafonné à 24 h", () => {
    expect(dureeVerrouMinutes(4)).toBe(0);
    expect(dureeVerrouMinutes(5)).toBe(15);
    expect(dureeVerrouMinutes(6)).toBe(30);
    expect(dureeVerrouMinutes(50)).toBe(1440);
    expect(cleTentative(" A@B.SN ")).toBe(cleTentative("a@b.sn"));
  });
  it("refuse les mots de passe faibles", () => {
    expect(controlerMotDePasse("court")).not.toHaveLength(0);
    expect(controlerMotDePasse("Azerty2026!!x")).not.toHaveLength(0);
    expect(controlerMotDePasse("moussa.diop2026X", { email: "moussa.diop@cab.sn" })).not.toHaveLength(0);
    expect(controlerMotDePasse("Baobab-Lumiere-47")).toEqual([]);
  });
  it("masque les adresses et oriente l'administrateur sans double authentification", () => {
    expect(masquerAdresse("Mama@Cabinet.sn")).toBe("m***@cabinet.sn");
    expect(redirectionDoubleAuth({ a2faManquante: true }, "/dashboard", undefined)).toBe("page");
    expect(redirectionDoubleAuth({ a2faManquante: true }, "/api/clients", undefined)).toBe("api");
    expect(redirectionDoubleAuth({ a2faManquante: true }, "/settings/double-authentification", undefined)).toBeNull();
    expect(redirectionDoubleAuth({ a2faManquante: true }, "/api/securite/double-authentification", undefined)).toBeNull();
    expect(redirectionDoubleAuth({ a2faManquante: true }, "/dashboard", "facultative")).toBeNull();
    expect(redirectionDoubleAuth({ a2faManquante: false }, "/dashboard", undefined)).toBeNull();
  });
});
