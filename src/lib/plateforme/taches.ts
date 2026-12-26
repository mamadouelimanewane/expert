import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";

// Trace des exécutions des tâches planifiées, pour l'écran Santé.

/** Erreurs remontées dans le résultat d'une tâche (clés contenant { erreur }). */
export function erreursDe(resultat: Record<string, unknown>): string[] {
  return Object.entries(resultat).filter(([, v]) => v && typeof v === "object" && "erreur" in (v as object)).map(([k, v]) => `${k} : ${(v as { erreur: string }).erreur}`);
}

export async function tracerTache(tache: "QUOTIDIENNE" | "SAUVEGARDE", debut: number, resultat: Record<string, unknown>) {
  const erreurs = erreursDe(resultat);
  const duree = Math.round((Date.now() - debut) / 1000);
  await prismaSystem.controlePlateforme.create({ data: { type: `TACHE_${tache}`, statut: erreurs.length ? "ANOMALIE" : "OK", resume: erreurs.length ? `${erreurs.length} étape(s) en erreur en ${duree} s : ${erreurs.join(" ; ").slice(0, 400)}` : `Terminée sans erreur en ${duree} s.`, details: JSON.parse(JSON.stringify(resultat)) as Prisma.InputJsonValue } }).catch(() => undefined);
}
