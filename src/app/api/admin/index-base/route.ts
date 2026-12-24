import { NextResponse } from "next/server";
import { MongoClient } from "mongodb";
import { requireOperateur } from "@/lib/securite/operateur";
import index from "@/lib/base/index-schema.json";

// Crée en production les index déclarés dans le schéma Prisma (MongoDB ne les crée qu'avec « prisma db push »).
// Idempotent : un index déjà présent est laissé tel quel ; un échec (doublons sur un index unique) est signalé, pas forcé.
export const maxDuration = 300;

export async function POST() {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "DATABASE_URL absente." }, { status: 500 });
  const client = new MongoClient(process.env.DATABASE_URL, { maxPoolSize: 2, serverSelectionTimeoutMS: 8000 });
  const resultat = { crees: 0, existants: 0, echecs: [] as { collection: string; champs: string[]; erreur: string }[] };
  try {
    const db = (await client.connect()).db();
    for (const i of index as { collection: string; champs: string[]; unique: boolean }[]) {
      const cles = Object.fromEntries(i.champs.map((c) => [c, 1 as const]));
      try {
        const avant = await db.collection(i.collection).indexes().catch(() => []);
        const deja = avant.some((x) => JSON.stringify(x.key) === JSON.stringify(cles));
        if (deja) { resultat.existants++; continue; }
        await db.collection(i.collection).createIndex(cles, i.unique ? { unique: true } : {});
        resultat.crees++;
      } catch (e) {
        resultat.echecs.push({ collection: i.collection, champs: i.champs, erreur: e instanceof Error ? e.message.slice(0, 200) : String(e) });
      }
    }
  } finally {
    await client.close().catch(() => {});
  }
  return NextResponse.json({ total: (index as unknown[]).length, ...resultat });
}
