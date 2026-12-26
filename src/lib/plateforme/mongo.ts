import { MongoClient, type Db } from "mongodb";

// Accès direct au pilote MongoDB pour les tâches de plateforme (sauvegarde,
// restauration, contrôle du cloisonnement) qui parcourent les collections
// brutes. Jamais utilisé pour les écrans des cabinets : ceux-ci passent par
// le client Prisma cloisonné.

type Cache = { principal?: Promise<MongoClient>; sauvegarde?: Promise<MongoClient> };
const g = globalThis as unknown as { __c360Mongo?: Cache };
const cache: Cache = (g.__c360Mongo ??= {});

function connecter(url: string, cle: keyof Cache) {
  return (cache[cle] ??= new MongoClient(url, { maxPoolSize: 4 }).connect());
}

/** Base principale de l'application. */
export async function basePrincipale(): Promise<{ client: MongoClient; db: Db } | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const client = await connecter(url, "principal");
  return { client, db: client.db() };
}

/**
 * Base de destination des sauvegardes : BACKUP_DATABASE_URL (grappe séparée,
 * recommandé) ou, à défaut, une base distincte sur la même grappe.
 */
export async function baseSauvegarde(): Promise<{ db: Db; separee: boolean } | null> {
  const separee = process.env.BACKUP_DATABASE_URL;
  if (separee) {
    const client = await connecter(separee, "sauvegarde");
    return { db: client.db(process.env.BACKUP_DATABASE_NAME || "cabinet360_sauvegardes"), separee: true };
  }
  const p = await basePrincipale();
  if (!p) return null;
  return { db: p.client.db(`${p.db.databaseName}_sauvegardes`), separee: false };
}
