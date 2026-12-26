import { createHash } from "node:crypto";
import { createGunzip, createGzip } from "node:zlib";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { BSON, GridFSBucket, ObjectId, type Db } from "mongodb";

const { EJSON } = BSON;
import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";
import { basePrincipale, baseSauvegarde } from "./mongo";
import {
  BUCKET_SAUVEGARDES, cabinetDuDocument, chiffreur, cleSauvegarde, collectionSauvegardee, dechiffreur,
  ecartsVerification, finConservation, nouveauVecteur, type CollectionSauvegardee, type TypeSauvegarde,
} from "./sauvegarde";

// Sauvegarde, vérification et restauration ciblée de la base.
// Format : un fichier par collection, lignes EJSON compressées (gzip) puis
// chiffrées (AES-256-GCM), rangé dans GridFS sur la base de sauvegarde.

const BUDGET_MS = 250_000;

async function bucketSauvegardes(): Promise<{ bucket: GridFSBucket; separee: boolean }> {
  const dest = await baseSauvegarde();
  if (!dest) throw new Error("Base de données non configurée (DATABASE_URL).");
  return { bucket: new GridFSBucket(dest.db, { bucketName: BUCKET_SAUVEGARDES }), separee: dest.separee };
}

/** Lance une sauvegarde complète ; renvoie son identifiant et son statut. */
export async function lancerSauvegarde(type: TypeSauvegarde, declencheePar: string, debutMs = Date.now()) {
  const cle = cleSauvegarde();
  const principale = await basePrincipale();
  if (!cle || !principale) throw new Error("Sauvegarde impossible : base ou secret de chiffrement non configuré.");
  const enCours = await prismaSystem.sauvegarde.findFirst({ where: { statut: "EN_COURS", debut: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (enCours) throw new Error("Une sauvegarde est déjà en cours.");
  const { bucket, separee } = await bucketSauvegardes();
  const debut = new Date();
  const s = await prismaSystem.sauvegarde.create({ data: { type, statut: "EN_COURS", destination: separee ? "SEPAREE" : "MEME_BASE", debut, declencheePar } });
  const faites: CollectionSauvegardee[] = [];
  try {
    const noms = (await principale.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter(collectionSauvegardee).sort();
    for (const nom of noms) {
      if (Date.now() - debutMs > BUDGET_MS) throw new Error(`Délai dépassé après ${faites.length} collections sur ${noms.length}.`);
      faites.push(await sauvegarderCollection(principale.db, nom, bucket, cle.cle, s.id));
    }
    const documents = faites.reduce((t, c) => t + c.documents, 0);
    const octets = faites.reduce((t, c) => t + c.octets, 0);
    await prismaSystem.sauvegarde.update({ where: { id: s.id }, data: {
      statut: "REUSSIE", fin: new Date(), collections: faites as unknown as Prisma.InputJsonValue,
      documents, octets: Math.min(octets, 2_000_000_000), conserverJusqua: finConservation(type, debut),
      testResultat: { cle: cle.empreinte, origineCle: cle.origine } as Prisma.InputJsonValue,
    } });
    return { id: s.id, statut: "REUSSIE" as const, collections: faites.length, documents, octets };
  } catch (e) {
    const erreur = e instanceof Error ? e.message : "erreur";
    await prismaSystem.sauvegarde.update({ where: { id: s.id }, data: { statut: "ECHEC", fin: new Date(), erreur, collections: faites as unknown as Prisma.InputJsonValue, conserverJusqua: finConservation("QUOTIDIENNE", debut) } });
    return { id: s.id, statut: "ECHEC" as const, erreur };
  }
}

async function sauvegarderCollection(db: Db, nom: string, bucket: GridFSBucket, cle: Buffer, sauvegardeId: string): Promise<CollectionSauvegardee> {
  const hash = createHash("sha256");
  let documents = 0;
  const curseur = db.collection(nom).find({}, { batchSize: 500 });
  async function* lignes() {
    for await (const doc of curseur) {
      const ligne = EJSON.stringify(doc, { relaxed: false }) + "\n";
      hash.update(ligne);
      documents++;
      yield Buffer.from(ligne);
    }
  }
  const iv = nouveauVecteur();
  const chiffre = chiffreur(cle, iv);
  const envoi = bucket.openUploadStream(`${sauvegardeId}/${nom}.ejson.gz.enc`, { metadata: { sauvegardeId, collection: nom } });
  await pipeline(Readable.from(lignes()), createGzip(), chiffre, envoi);
  const tag = chiffre.getAuthTag();
  return { nom, documents, octets: envoi.length, sha256: hash.digest("hex"), fichierId: (envoi.id as ObjectId).toHexString(), iv: iv.toString("base64"), tag: tag.toString("base64") };
}

/** Relit un fichier de sauvegarde ligne à ligne (déchiffrement + décompression). */
async function relireCollection(bucket: GridFSBucket, c: CollectionSauvegardee, cle: Buffer, surDocument?: (doc: Record<string, unknown>) => void | Promise<void>) {
  const hash = createHash("sha256");
  let documents = 0, reste = "";
  const traiter = async (ligne: string) => {
    if (!ligne) return;
    hash.update(ligne + "\n");
    documents++;
    if (surDocument) await surDocument(EJSON.parse(ligne, { relaxed: false }) as Record<string, unknown>);
  };
  const lecteur = new Writable({
    async write(morceau: Buffer, _enc, fini) {
      try {
        const lignes = (reste + morceau.toString("utf8")).split("\n");
        reste = lignes.pop() ?? "";
        for (const l of lignes) await traiter(l);
        fini();
      } catch (e) { fini(e as Error); }
    },
    async final(fini) { try { await traiter(reste); fini(); } catch (e) { fini(e as Error); } },
  });
  await pipeline(bucket.openDownloadStream(new ObjectId(c.fichierId)), dechiffreur(cle, Buffer.from(c.iv, "base64"), Buffer.from(c.tag, "base64")), createGunzip(), lecteur);
  return { documents, sha256: hash.digest("hex") };
}

/**
 * Test de restauration : relit chaque fichier de la sauvegarde, vérifie le
 * nombre de documents et l'empreinte, puis restaure réellement la collection
 * des cabinets dans une base temporaire supprimée aussitôt.
 */
export async function testerRestauration(sauvegardeId?: string, debutMs = Date.now()) {
  const cle = cleSauvegarde();
  if (!cle) throw new Error("Secret de chiffrement non configuré.");
  const s = sauvegardeId
    ? await prismaSystem.sauvegarde.findUnique({ where: { id: sauvegardeId } })
    : await prismaSystem.sauvegarde.findFirst({ where: { statut: "REUSSIE" }, orderBy: { debut: "desc" } });
  if (!s || s.statut !== "REUSSIE") throw new Error("Aucune sauvegarde réussie à tester.");
  const { bucket } = await bucketSauvegardes();
  const collections = (s.collections ?? []) as unknown as CollectionSauvegardee[];
  const ecarts: string[] = [];
  let verifiees = 0, documents = 0, incomplet = false;
  for (const c of collections) {
    if (Date.now() - debutMs > BUDGET_MS) { incomplet = true; break; }
    try {
      const relu = await relireCollection(bucket, c, cle.cle);
      ecarts.push(...ecartsVerification(c, relu).map((e) => `${c.nom} : ${e}`));
      documents += relu.documents;
      verifiees++;
    } catch (e) { ecarts.push(`${c.nom} : illisible (${e instanceof Error ? e.message : "erreur"})`); }
  }
  // Restauration réelle d'une collection dans une base jetable.
  let restaurationReelle: string = "non faite";
  const principale = await basePrincipale();
  const cabinets = collections.find((c) => c.nom === "Cabinet");
  if (principale && cabinets && !incomplet) {
    const temp = principale.client.db(`restauration_test_${Date.now()}`);
    try {
      const docs: Record<string, unknown>[] = [];
      await relireCollection(bucket, cabinets, cle.cle, (d) => { docs.push(d); });
      if (docs.length) await temp.collection("Cabinet").insertMany(docs, { ordered: false });
      const n = await temp.collection("Cabinet").countDocuments();
      restaurationReelle = n === cabinets.documents ? `réussie (${n} cabinets restaurés puis effacés)` : `écart : ${n} restaurés au lieu de ${cabinets.documents}`;
      if (n !== cabinets.documents) ecarts.push(`Restauration réelle : ${restaurationReelle}`);
    } catch (e) {
      restaurationReelle = `échec (${e instanceof Error ? e.message : "erreur"})`;
      ecarts.push(`Restauration réelle : ${restaurationReelle}`);
    } finally { await temp.dropDatabase().catch(() => undefined); }
  }
  const ok = !ecarts.length && !incomplet;
  const resultat = { ok, verifiees, total: collections.length, documents, ecarts: ecarts.slice(0, 50), incomplet, restaurationReelle, cle: cle.empreinte };
  await prismaSystem.sauvegarde.update({ where: { id: s.id }, data: { testeLe: new Date(), testResultat: resultat as Prisma.InputJsonValue } });
  await prismaSystem.controlePlateforme.create({ data: {
    type: "RESTAURATION", statut: ok ? "OK" : incomplet ? "ECHEC" : "ANOMALIE",
    resume: ok ? `Sauvegarde du ${s.debut.toISOString().slice(0, 10)} relue : ${verifiees} collections, ${documents} documents, ${restaurationReelle}.` : incomplet ? `Test interrompu (délai) après ${verifiees} collections sur ${collections.length}.` : `${ecarts.length} écart(s) sur la sauvegarde du ${s.debut.toISOString().slice(0, 10)}.`,
    details: resultat as Prisma.InputJsonValue,
  } });
  return resultat;
}

/** Collections contenant des documents rattachés à un cabinet (champ cabinetId). */
function collectionsDuCabinet(): Set<string> {
  const noms = new Set<string>(["Cabinet"]);
  for (const m of Prisma.dmmf.datamodel.models) if (m.fields.some((f) => f.name === "cabinetId")) noms.add(m.dbName ?? m.name);
  return noms;
}

/**
 * Restauration ciblée d'un cabinet : ne réinsère que les documents absents
 * aujourd'hui (jamais d'écrasement). Le mode aperçu compte sans écrire.
 */
export async function restaurerCabinet(sauvegardeId: string, cabinetId: string, options: { apercu: boolean; collections?: string[] }, debutMs = Date.now()) {
  const cle = cleSauvegarde();
  const principale = await basePrincipale();
  if (!cle || !principale) throw new Error("Base ou secret de chiffrement non configuré.");
  const s = await prismaSystem.sauvegarde.findUnique({ where: { id: sauvegardeId } });
  if (!s || s.statut !== "REUSSIE") throw new Error("Sauvegarde introuvable ou incomplète.");
  const { bucket } = await bucketSauvegardes();
  const cibles = collectionsDuCabinet();
  const choisies = (s.collections as unknown as CollectionSauvegardee[]).filter((c) => cibles.has(c.nom) && (!options.collections?.length || options.collections.includes(c.nom)));
  const parCollection: { nom: string; dansSauvegarde: number; absents: number; restaures: number }[] = [];
  let incomplet = false;
  for (const c of choisies) {
    if (Date.now() - debutMs > BUDGET_MS) { incomplet = true; break; }
    const docs: Record<string, unknown>[] = [];
    await relireCollection(bucket, c, cle.cle, (d) => {
      const appartient = c.nom === "Cabinet" ? String((d._id as ObjectId)?.toHexString?.() ?? d._id) === cabinetId : cabinetDuDocument(d) === cabinetId;
      if (appartient) docs.push(d);
    });
    if (!docs.length) continue;
    const col = principale.db.collection(c.nom);
    const absents: Record<string, unknown>[] = [];
    for (let i = 0; i < docs.length; i += 500) {
      const lot = docs.slice(i, i + 500);
      const presents = new Set((await col.find({ _id: { $in: lot.map((d) => d._id) } } as never, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id)));
      absents.push(...lot.filter((d) => !presents.has(String(d._id))));
    }
    let restaures = 0;
    if (!options.apercu && absents.length) {
      for (let i = 0; i < absents.length; i += 500) {
        const r = await col.insertMany(absents.slice(i, i + 500) as never[], { ordered: false }).catch((e: { result?: { insertedCount?: number } }) => ({ insertedCount: e?.result?.insertedCount ?? 0 }));
        restaures += r.insertedCount;
      }
    }
    parCollection.push({ nom: c.nom, dansSauvegarde: docs.length, absents: absents.length, restaures });
  }
  return { apercu: options.apercu, incomplet, sauvegarde: s.debut, parCollection, absents: parCollection.reduce((t, c) => t + c.absents, 0), restaures: parCollection.reduce((t, c) => t + c.restaures, 0) };
}

/** Supprime les sauvegardes arrivées en fin de conservation. */
export async function purgerSauvegardes(maintenant = new Date()) {
  const expirees = await prismaSystem.sauvegarde.findMany({ where: { conserverJusqua: { lt: maintenant }, statut: { in: ["REUSSIE", "ECHEC"] } }, take: 50 });
  if (!expirees.length) return 0;
  const { bucket } = await bucketSauvegardes();
  for (const s of expirees) {
    for (const c of ((s.collections ?? []) as unknown as CollectionSauvegardee[])) await bucket.delete(new ObjectId(c.fichierId)).catch(() => undefined);
    await prismaSystem.sauvegarde.update({ where: { id: s.id }, data: { statut: "SUPPRIMEE" } });
  }
  return expirees.length;
}
