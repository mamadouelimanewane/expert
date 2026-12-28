import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { apercuCle, chiffrerCle, connecteursCabinet, enregistrerConnecteurs, vuePublique } from "@/lib/connecteurs/cabinet";
import { verifierConfigFne } from "@/lib/efacture/cote-ivoire";
import { etatPreparation } from "@/lib/paiements/pi-spi";

// Connecteurs externes du cabinet : FNE (Côte d'Ivoire) et PI-SPI (BCEAO).
// Lecture : tout le personnel, sans aucun secret. Écriture : administrateur, compte réel.

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [c, cab] = await Promise.all([
    connecteursCabinet(session.cabinetId),
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { pays: true } }),
  ]);
  return NextResponse.json({ pays: cab?.pays ?? "SN", ...vuePublique(c), pispiEtat: etatPreparation(c.pispi), estAdmin: session.role === "ADMIN" });
}

type Corps = {
  fne?: { url?: string; cle?: string; pointDeVente?: string; etablissement?: string; mode?: string };
  pispi?: { partenaire?: string; url?: string; cle?: string; alias?: string };
  supprimer?: "fne" | "pispi";
};

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  const refus = refusDemonstration(session);
  if (refus) return refus;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const b = (await req.json().catch(() => null)) as Corps | null;
  if (!b) return NextResponse.json({ error: "Corps invalide." }, { status: 400 });
  const c = await connecteursCabinet(session.cabinetId);
  const maintenant = new Date().toISOString();
  let detail = "";

  if (b.supprimer === "fne" || b.supprimer === "pispi") {
    delete c[b.supprimer];
    detail = `Connecteur ${b.supprimer.toUpperCase()} supprimé`;
  } else if (b.fne) {
    const f = b.fne;
    const erreurs = verifierConfigFne({ url: f.url, pointDeVente: f.pointDeVente, etablissement: f.etablissement });
    const cle = (f.cle ?? "").trim();
    if (!cle && !c.fne?.cleChiffree) erreurs.push("Clé API FNE requise (onglet Paramétrage de votre espace FNE).");
    if (cle && cle.length < 16) erreurs.push("Clé API FNE trop courte.");
    if (erreurs.length) return NextResponse.json({ error: erreurs.join(" ") }, { status: 400 });
    c.fne = {
      url: f.url!.trim(),
      cleChiffree: cle ? chiffrerCle(cle) : c.fne!.cleChiffree,
      apercu: cle ? apercuCle(cle) : c.fne!.apercu,
      pointDeVente: f.pointDeVente!.trim(),
      etablissement: f.etablissement!.trim(),
      mode: f.mode === "PRODUCTION" ? "PRODUCTION" : "TEST",
      majLe: maintenant,
      majPar: session.id,
    };
    detail = `Connecteur FNE enregistré (${c.fne.mode === "PRODUCTION" ? "production" : "test"})`;
  } else if (b.pispi) {
    const p = b.pispi;
    const partenaire = (p.partenaire ?? "").trim();
    if (!partenaire) return NextResponse.json({ error: "Nom de l'établissement agréé requis." }, { status: 400 });
    const url = (p.url ?? "").trim();
    if (url && !/^https:\/\/[^\s]+$/i.test(url)) return NextResponse.json({ error: "Adresse du partenaire invalide (https requis)." }, { status: 400 });
    const cle = (p.cle ?? "").trim();
    c.pispi = {
      partenaire,
      url,
      cleChiffree: cle ? chiffrerCle(cle) : c.pispi?.cleChiffree ?? "",
      apercu: cle ? apercuCle(cle) : c.pispi?.apercu ?? "",
      alias: (p.alias ?? "").trim() || null,
      majLe: maintenant,
      majPar: session.id,
    };
    detail = `Partenaire PI-SPI enregistré : ${partenaire}`;
  } else {
    return NextResponse.json({ error: "Rien à enregistrer." }, { status: 400 });
  }

  await enregistrerConnecteurs(session.cabinetId, c);
  await prismaSystem.auditLog.create({ data: { cabinetId: session.cabinetId, userId: session.id, action: "UPDATE", entity: "CABINET", entityId: session.cabinetId, details: detail } }).catch(() => undefined);
  return NextResponse.json({ ok: true, ...vuePublique(c), pispiEtat: etatPreparation(c.pispi) });
}
