import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Double authentification par code à 6 chiffres (RFC 6238, compatible
// Google Authenticator, Microsoft Authenticator, 2FAS, Aegis…).
// Aucune dépendance : HMAC-SHA1 de Node, pas de 30 s, tolérance d'un pas.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buf: Buffer): string {
  let bits = 0, val = 0, out = "";
  for (const b of buf) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += ALPHABET[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += ALPHABET[(val << (5 - bits)) & 31];
  return out;
}

export function deBase32(s: string): Buffer {
  const propre = s.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0, val = 0; const out: number[] = [];
  for (const c of propre) {
    val = (val << 5) | ALPHABET.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export function nouveauSecret(): string { return base32(randomBytes(20)); }

export function hotp(secret: string, compteur: number): string {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(compteur));
  const h = createHmac("sha1", deBase32(secret)).update(c).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

export function totp(secret: string, quand = Date.now()): string { return hotp(secret, Math.floor(quand / 30_000)); }

/** Renvoie le pas accepté (pour refuser le rejeu du même code), ou null. */
export function verifierTotp(secret: string, code: string, quand = Date.now(), dernierPas?: number | null): number | null {
  const c = (code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const pas = Math.floor(quand / 30_000);
  for (const d of [0, -1, 1]) {
    const p = pas + d;
    if (dernierPas != null && p <= dernierPas) continue;
    const attendu = Buffer.from(hotp(secret, p)); const recu = Buffer.from(c);
    if (timingSafeEqual(attendu, recu)) return p;
  }
  return null;
}

export function lienOtpauth(secret: string, compte: string, emetteur = "Cabinet 360"): string {
  const label = encodeURIComponent(`${emetteur}:${compte}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(emetteur)}&algorithm=SHA1&digits=6&period=30`;
}

export function grouper(secret: string): string { return secret.match(/.{1,4}/g)?.join(" ") ?? secret; }

// ── Codes de secours : 10 codes à usage unique, conservés hachés ──
export function nouveauxCodesSecours(n = 10): string[] {
  return Array.from({ length: n }, () => { const h = randomBytes(5).toString("hex").toUpperCase(); return `${h.slice(0, 5)}-${h.slice(5)}`; });
}
export function empreinteCode(code: string): string { return createHash("sha256").update(code.toUpperCase().replace(/[^0-9A-F]/g, "")).digest("hex"); }
/** Renvoie la liste des empreintes restantes si le code est bon, sinon null. */
export function consommerCodeSecours(empreintes: string[], code: string): string[] | null {
  const e = empreinteCode(code);
  if (!empreintes.includes(e)) return null;
  return empreintes.filter((x) => x !== e);
}

// ── Chiffrement du secret en base (AES-256-GCM, clé dérivée de NEXTAUTH_SECRET) ──
function cle(): Buffer {
  const base = process.env.TOTP_CLE || process.env.NEXTAUTH_SECRET;
  if (!base) throw new Error("NEXTAUTH_SECRET manquant : double authentification indisponible");
  return createHash("sha256").update(`cabinet360-totp:${base}`).digest();
}
export function chiffrer(texte: string): string {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(texte, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), corps].map((b) => b.toString("base64url")).join(".");
}
export function dechiffrer(paquet: string): string {
  const [iv, tag, corps] = paquet.split(".").map((x) => Buffer.from(x, "base64url"));
  const d = createDecipheriv("aes-256-gcm", cle(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(corps), d.final()]).toString("utf8");
}
