import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Règles pures des sauvegardes : clé de chiffrement, format, conservation.

export const CONSERVATION_QUOTIDIENNE_JOURS = 30;
export const CONSERVATION_MENSUELLE_JOURS = 365;
export const BUCKET_SAUVEGARDES = "sauvegardes";

/** Collections jamais sauvegardées (techniques ou recréées). */
export function collectionSauvegardee(nom: string): boolean {
  return !nom.startsWith("system.") && !nom.startsWith("restauration_test");
}

/**
 * Clé AES-256 : BACKUP_ENCRYPTION_KEY (recommandé, à garder aussi hors de Vercel
 * pour pouvoir relire les sauvegardes en cas de perte du compte), sinon dérivée
 * du secret de session.
 */
export function cleSauvegarde(env: Record<string, string | undefined> = process.env): { cle: Buffer; origine: "dediee" | "derivee"; empreinte: string } | null {
  const dediee = env.BACKUP_ENCRYPTION_KEY?.trim();
  const source = dediee || env.NEXTAUTH_SECRET || env.AUTH_SECRET;
  if (!source) return null;
  const cle = createHash("sha256").update(dediee ? `c360-sauvegarde:${dediee}` : `c360-sauvegarde-derivee:${source}`).digest();
  return { cle, origine: dediee ? "dediee" : "derivee", empreinte: createHash("sha256").update(cle).digest("hex").slice(0, 12) };
}

export function nouveauVecteur() { return randomBytes(12); }

export function chiffreur(cle: Buffer, iv: Buffer) { return createCipheriv("aes-256-gcm", cle, iv); }
export function dechiffreur(cle: Buffer, iv: Buffer, tag: Buffer) {
  const d = createDecipheriv("aes-256-gcm", cle, iv);
  d.setAuthTag(tag);
  return d;
}

/** Chiffrement d'un tampon entier (tests, petits fichiers). */
export function chiffrerTampon(cle: Buffer, clair: Buffer): { iv: Buffer; tag: Buffer; donnees: Buffer } {
  const iv = nouveauVecteur();
  const c = chiffreur(cle, iv);
  const donnees = Buffer.concat([c.update(clair), c.final()]);
  return { iv, tag: c.getAuthTag(), donnees };
}
export function dechiffrerTampon(cle: Buffer, iv: Buffer, tag: Buffer, donnees: Buffer): Buffer {
  const d = dechiffreur(cle, iv, tag);
  return Buffer.concat([d.update(donnees), d.final()]);
}

export type TypeSauvegarde = "QUOTIDIENNE" | "MENSUELLE" | "MANUELLE";

/** Le 1er du mois, la sauvegarde automatique est mensuelle (gardée un an). */
export function typeAutomatique(date: Date): TypeSauvegarde {
  return date.getUTCDate() === 1 ? "MENSUELLE" : "QUOTIDIENNE";
}

export function finConservation(type: TypeSauvegarde, debut: Date): Date {
  const jours = type === "MENSUELLE" ? CONSERVATION_MENSUELLE_JOURS : CONSERVATION_QUOTIDIENNE_JOURS;
  return new Date(debut.getTime() + jours * 86_400_000);
}

export type CollectionSauvegardee = { nom: string; documents: number; octets: number; sha256: string; fichierId: string; iv: string; tag: string };

/** Compare un fichier relu à ce que la sauvegarde avait noté. */
export function ecartsVerification(attendu: { documents: number; sha256: string }, relu: { documents: number; sha256: string }): string[] {
  const e: string[] = [];
  if (attendu.documents !== relu.documents) e.push(`${relu.documents} documents relus au lieu de ${attendu.documents}`);
  if (attendu.sha256 !== relu.sha256) e.push("empreinte différente : fichier altéré ou incomplet");
  return e;
}

/** État affiché à l'opérateur : vert si une sauvegarde réussie a moins de 26 h. */
export function etatSauvegardes(derniereReussie: Date | null, maintenant = new Date()): { niveau: "ok" | "retard" | "aucune"; heures: number | null } {
  if (!derniereReussie) return { niveau: "aucune", heures: null };
  const heures = Math.round((maintenant.getTime() - derniereReussie.getTime()) / 3_600_000);
  return { niveau: heures <= 26 ? "ok" : "retard", heures };
}

/** Identifiant de cabinet porté par un document brut (ObjectId ou chaîne). */
export function cabinetDuDocument(doc: Record<string, unknown>): string | null {
  const v = doc.cabinetId as { toHexString?: () => string } | string | null | undefined;
  if (!v) return null;
  if (typeof v === "string") return v;
  return typeof v.toHexString === "function" ? v.toHexString() : String(v);
}
