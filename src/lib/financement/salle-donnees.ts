// Salle de données : partage de documents d'un client avec une banque ou un investisseur, par lien nominatif.
// Le jeton n'est jamais conservé en clair (empreinte SHA-256) ; chaque lien expire, peut être révoqué et
// journalise les ouvertures et téléchargements.

import { createHash, randomBytes } from "node:crypto";

export const DUREES_LIEN_JOURS = [7, 14, 30, 60, 90] as const;
export const JOURNAL_MAX = 200;

export function nouveauJeton() {
  const jeton = randomBytes(32).toString("hex");
  return { jeton, empreinte: empreinteJeton(jeton) };
}

export const empreinteJeton = (jeton: string) => createHash("sha256").update(jeton).digest("hex");
export const jetonBienForme = (jeton: string) => /^[a-f0-9]{64}$/.test(jeton);

export type EtatLien = "ACTIF" | "EXPIRE" | "REVOQUE";
export function etatLien(l: { expireLe: Date | string; revoqueLe?: Date | string | null }, maintenant: Date): EtatLien {
  if (l.revoqueLe) return "REVOQUE";
  return new Date(l.expireLe).getTime() <= maintenant.getTime() ? "EXPIRE" : "ACTIF";
}

export type EntreeJournal = { le: string; action: "OUVERTURE" | "TELECHARGEMENT"; documentId?: string; ip?: string };

/** Ajoute une entrée au journal en gardant les plus récentes. */
export function ajouterAuJournal(journal: unknown, e: EntreeJournal): EntreeJournal[] {
  const liste = Array.isArray(journal) ? (journal as EntreeJournal[]) : [];
  return [...liste, e].slice(-JOURNAL_MAX);
}

/** Masque la fin d'une adresse IP pour le journal (minimisation des données). */
export function ipMasquee(ip: string | null | undefined): string | undefined {
  if (!ip) return undefined;
  const v4 = ip.match(/^(\d+\.\d+\.\d+)\.\d+$/);
  if (v4) return `${v4[1]}.x`;
  return ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : undefined;
}

export const nomFichierSur = (nom: string) => nom.replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 150) || "document";
