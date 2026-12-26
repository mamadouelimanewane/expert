import { createHash } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";

// Journal des actions opérateurs, chaîné : chaque ligne porte l'empreinte de
// la précédente. Modifier ou supprimer une ligne casse la chaîne, ce que la
// vérification signale.

export const ORIGINE_CHAINE = "0".repeat(64);

export type LigneJournal = { createdAt: Date; operateur: string; action: string; cabinetCible: string | null; details: string };

export function empreinteLigne(precedente: string, l: LigneJournal): string {
  return createHash("sha256").update([precedente, l.createdAt.toISOString(), l.operateur.toLowerCase(), l.action, l.cabinetCible ?? "", l.details].join("\u241f")).digest("hex");
}

/** Vérifie une suite de lignes (ordre chronologique) ; renvoie l'index de la première rupture. */
export function verifierChaine(lignes: (LigneJournal & { hash: string; hashPrecedent: string })[]): { ok: boolean; rupture: number | null } {
  let precedente = lignes[0]?.hashPrecedent ?? ORIGINE_CHAINE;
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    if (l.hashPrecedent !== precedente || empreinteLigne(precedente, l) !== l.hash) return { ok: false, rupture: i };
    precedente = l.hash;
  }
  return { ok: true, rupture: null };
}

/** Inscrit une action opérateur dans le journal chaîné (et ne fait jamais échouer l'action). */
export async function journalOperateur(operateur: string, action: string, details: string, cabinetCible?: string | null) {
  try {
    const derniere = await prismaSystem.journalOperateur.findFirst({ orderBy: { createdAt: "desc" }, select: { hash: true } });
    const ligne: LigneJournal = { createdAt: new Date(), operateur, action, cabinetCible: cabinetCible ?? null, details: details.slice(0, 2000) };
    const hashPrecedent = derniere?.hash ?? ORIGINE_CHAINE;
    await prismaSystem.journalOperateur.create({ data: { ...ligne, hashPrecedent, hash: empreinteLigne(hashPrecedent, ligne) } });
  } catch (e) { console.error("Journal opérateur :", e); }
}

/** Vérifie tout le journal (les 20 000 dernières lignes). */
export async function verifierJournalOperateur() {
  const lignes = await prismaSystem.journalOperateur.findMany({ orderBy: { createdAt: "asc" }, take: 20_000 });
  const r = verifierChaine(lignes);
  return { ...r, lignes: lignes.length, ligneRompue: r.rupture === null ? null : { date: lignes[r.rupture].createdAt, action: lignes[r.rupture].action } };
}
