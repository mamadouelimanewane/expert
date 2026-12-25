import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const nouveauSecret = () => randomBytes(32).toString("base64url");
export const empreinteSecret = (s: string) => createHash("sha256").update(s).digest("hex");
export function secretValide(recu: string | null, empreinte: string): boolean {
  if (!recu) return false;
  const a = Buffer.from(empreinteSecret(recu)), b = Buffer.from(empreinte);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type OperationRecue = { date: string; libelle: string; montant: number; sens: "IN" | "OUT"; reference?: string };
/** Normalise les opérations reçues ; montant signé accepté (négatif = sortie). */
export function normaliserOperations(brut: unknown): { operations: OperationRecue[]; rejets: number } {
  const liste = Array.isArray(brut) ? brut : [];
  let rejets = 0;
  const operations: OperationRecue[] = [];
  for (const o of liste.slice(0, 1000)) {
    const x = o as Record<string, unknown>;
    const date = typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(x.date) ? x.date.slice(0, 10) : null;
    const m = Number(x.montant ?? x.amount);
    const libelle = String(x.libelle ?? x.label ?? x.description ?? "").trim().slice(0, 300);
    if (!date || !Number.isFinite(m) || m === 0 || !libelle) { rejets++; continue; }
    const sens = x.sens === "IN" || x.sens === "OUT" ? x.sens : m < 0 ? "OUT" : "IN";
    operations.push({ date, libelle, montant: Math.abs(Math.round(m * 100) / 100), sens, reference: String(x.reference ?? x.id ?? "").slice(0, 80) });
  }
  return { operations, rejets };
}
