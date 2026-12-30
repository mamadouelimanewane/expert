import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { refusDemonstration, requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { AuditService } from "@/lib/audit";
import { positionner, type Ratios } from "@/lib/benchmark/portefeuille";
import { listeClients } from "@/lib/financement/serveur";
import { contribuer, normSecteur, ratiosPortefeuille, SEUIL_CABINETS, SEUIL_DOSSIERS } from "@/lib/benchmark/serveur";

export const maxDuration = 60;
const exerciceDe = (v: string | null) => (/^\d{4}$/.test(v ?? "") ? v! : String(new Date().getFullYear()));

// GET ?clientId=&exercice= : adhésion du cabinet et, s'il contribue, le dossier face aux dossiers anonymes des autres
// cabinets contributeurs du même secteur (au moins 5 cabinets et 10 dossiers, sinon rien n'est montré).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cab = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { partageBenchmark: true, partageBenchmarkLe: true } });
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const exercice = exerciceDe(u.searchParams.get("exercice"));
  const etat = { adhesion: Boolean(cab?.partageBenchmark), depuis: cab?.partageBenchmarkLe ?? null, seuils: { cabinets: SEUIL_CABINETS, dossiers: SEUIL_DOSSIERS } };
  if (!etat.adhesion || !isObjectId(clientId)) return NextResponse.json({ ...etat, clients: etat.adhesion ? await listeClients(session.cabinetId!) : [] });
  const { clients, ratios } = await ratiosPortefeuille(session.cabinetId!, exercice);
  const cible = clients.find((c) => c.id === clientId);
  if (!cible) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const r = ratios.get(clientId);
  if (!r) return NextResponse.json({ ...etat, erreur: `Pas de chiffre d'affaires comptabilisé pour ce dossier en ${exercice}.` });
  const secteur = normSecteur(cible.sector);
  if (!secteur) return NextResponse.json({ ...etat, erreur: "Renseignez le secteur d'activité du dossier pour le comparer." });
  const pairs = await prismaSystem.ratiosAnonymes.findMany({ where: { secteur, exercice, cabinetId: { not: session.cabinetId! } }, select: { cabinetId: true, ratios: true } });
  const nbCabinets = new Set(pairs.map((p) => p.cabinetId)).size;
  const suffisant = nbCabinets >= SEUIL_CABINETS && pairs.length >= SEUIL_DOSSIERS;
  return NextResponse.json({
    ...etat, exercice, secteur: cible.sector, dossiers: pairs.length, cabinets: suffisant ? nbCabinets : null, suffisant, ratios: r,
    positions: suffisant ? positionner(r, pairs.map((p) => ({ chiffreAffaires: 0, ...(p.ratios as Omit<Ratios, "chiffreAffaires">) })), SEUIL_DOSSIERS) : [],
  });
}

// POST { action: "adherer" | "rafraichir" | "retirer", exercice? } — l'adhésion et le retrait sont réservés à l'administrateur.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const demo = refusDemonstration(session);
  if (demo) return demo;
  const body = (await req.json().catch(() => ({}))) as { action?: string; exercice?: string };
  const cabinetId = session.cabinetId!;
  const exercice = exerciceDe(body.exercice ?? null);
  if (body.action === "retirer") {
    if (session.role !== "ADMIN") return NextResponse.json({ error: "Seul l'administrateur du cabinet peut retirer l'adhésion." }, { status: 403 });
    await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { partageBenchmark: false, partageBenchmarkLe: null } });
    const { count } = await prismaSystem.ratiosAnonymes.deleteMany({ where: { cabinetId } });
    await AuditService.log({ action: "UPDATE", entity: "CABINET", entityId: cabinetId, details: `Retrait du référentiel anonyme inter-cabinets (${count} contribution(s) supprimée(s))` }).catch(() => undefined);
    return NextResponse.json({ adhesion: false, supprimees: count });
  }
  if (body.action === "adherer") {
    if (session.role !== "ADMIN") return NextResponse.json({ error: "Seul l'administrateur du cabinet peut adhérer." }, { status: 403 });
    await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { partageBenchmark: true, partageBenchmarkLe: new Date() } });
  } else if (body.action === "rafraichir") {
    const cab = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { partageBenchmark: true } });
    if (!cab?.partageBenchmark) return NextResponse.json({ error: "Le cabinet n'adhère pas au référentiel." }, { status: 409 });
  } else return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  const n = await contribuer(cabinetId, exercice);
  await AuditService.log({ action: "UPDATE", entity: "CABINET", entityId: cabinetId, details: `Référentiel anonyme inter-cabinets : ${n} dossier(s) ${exercice} contribué(s) (ratios seuls, sans nom ni montant exact)` }).catch(() => undefined);
  return NextResponse.json({ adhesion: true, contributions: n, exercice });
}
