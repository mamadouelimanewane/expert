import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { tableauFluxTresorerie } from "@/lib/compta/tft";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";
import { MODELES_DGID, remplissageModeleNormal } from "@/lib/ohada/modele-dgid";
import { remplirClasseur, serieExcel } from "@/lib/xlsx/remplir-modele";

export const maxDuration = 60;

// Le modèle officiel est téléchargé depuis la plateforme Sen-ETAFI de la DGID (mis en cache quelques heures).
let cache: { buf: Buffer; le: number } | null = null;
async function modeleNormal() {
  if (cache && Date.now() - cache.le < 6 * 3600_000) return cache.buf;
  const r = await fetch(MODELES_DGID.NORMAL, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`La plateforme Sen-ETAFI a répondu ${r.status}.`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 10_000 || buf.readUInt32LE(0) !== 0x04034b50) throw new Error("Le fichier reçu de Sen-ETAFI n'est pas un classeur Excel.");
  cache = { buf, le: Date.now() };
  return buf;
}

async function flux(clientId: string, exercice: number) {
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 });
  if (!lignes.length) return null;
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  return tableauFluxTresorerie(lignes.filter((l) => an.has(l.ecritureId)), lignes.filter((l) => !an.has(l.ecritureId))).lignes as Record<string, number>;
}

// GET : liasse du dossier écrite dans le classeur officiel de la DGID (système normal), prête à déposer sur Sen-ETAFI après contrôle.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  if (u.searchParams.get("verifierModele") === "1") {
    try { const b = await modeleNormal(); return NextResponse.json({ ok: true, octets: b.length }); } catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "erreur réseau" }, { status: 502 }); }
  }
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const l = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in l) return NextResponse.json({ error: l.erreur }, { status: l.statut });
  let modele: Buffer;
  try { modele = await modeleNormal(); } catch (e) { return NextResponse.json({ error: `Modèle officiel indisponible : ${e instanceof Error ? e.message : "erreur réseau"} Réessayez plus tard.` }, { status: 502 }); }
  const [bN, bN1, fN, fN1] = await Promise.all([bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1), flux(clientId, exercice), flux(clientId, exercice - 1)]);
  const mois = Math.max(1, Math.round((bN.fin.getTime() - bN.debut.getTime()) / (30.44 * 86_400_000)));
  const remplissage = remplissageModeleNormal(l.etats, { n: fN, n1: fN1 }, { raisonSociale: l.identification.raisonSociale, nif: l.identification.nif, rccm: l.identification.rccm, adresse: l.identification.adresse, debut: bN.debut, fin: bN.fin, finPrecedent: l.comparatif ? bN1.fin : null, dureeMois: mois }, serieExcel);
  const { fichier, manquants } = remplirClasseur(modele, remplissage);
  const nom = `Etats financiers DGID ${l.identification.raisonSociale} ${exercice}`.replace(/[^\p{L}\p{N} _-]/gu, " ").replace(/\s+/g, " ").trim();
  return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="etats-financiers-dgid-${exercice}.xlsx"; filename*=UTF-8''${encodeURIComponent(nom)}.xlsx`, "X-Elements-Non-Places": encodeURIComponent(manquants.join(" ; ").slice(0, 1500)) } });
}
