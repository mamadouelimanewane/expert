import { createHash } from "node:crypto";
import type { LigneProposition } from "./regles";

/** Empreinte de ce que le client accepte : contenu, signataire, date. */
export function empreinteAcceptation(p: { id: string; titre: string; lignes: LigneProposition[]; conditions?: string | null; signataire: string; at: string }) {
  return createHash("sha256").update(JSON.stringify([p.id, p.titre, p.lignes, p.conditions ?? "", p.signataire, p.at])).digest("hex");
}
