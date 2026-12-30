import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { etatMethode } from "@/lib/audit/methode-serveur";
import type { Signature } from "@/lib/audit/methode";
import { AuditService } from "@/lib/audit";

const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signer"), missionId: z.string().regex(/^[0-9a-f]{24}$/i), niveau: z.enum(["PREPARATION", "REVUE", "SIGNATURE"]) }),
  z.object({ action: z.literal("deverrouiller"), missionId: z.string().regex(/^[0-9a-f]{24}$/i), motif: z.string().trim().min(15).max(2000) }),
]);

// POST signer : préparé → revu → signé. La signature de l'associé verrouille le dossier.
// POST deverrouiller : réservé à l'administrateur, avec motif tracé ; les signatures de revue et d'associé sont retirées.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Demande invalide (motif de 15 caractères au moins pour un déverrouillage)." }, { status: 400 });
  const { missionId } = p.data;
  const etat = await etatMethode(session.cabinetId, missionId, null, session);
  if (!etat) return NextResponse.json({ error: "Mission d'audit introuvable." }, { status: 404 });
  const planif = await prisma.auditPlanification.findFirst({ where: { cabinetId: session.cabinetId, missionId }, select: { id: true, signatures: true, verrouilleLe: true, conclusion: true } });
  if (!planif) return NextResponse.json({ error: "Documentez d'abord les seuils et les risques." }, { status: 400 });
  const signatures = (Array.isArray(planif.signatures) ? planif.signatures : []) as Signature[];

  if (p.data.action === "deverrouiller") {
    if (session.role !== "ADMIN") return NextResponse.json({ error: "Seul un administrateur du cabinet peut déverrouiller un dossier signé." }, { status: 403 });
    if (!planif.verrouilleLe) return NextResponse.json({ error: "Le dossier n'est pas verrouillé." }, { status: 409 });
    const conclusion = { ...((planif.conclusion ?? {}) as object), deverrouillages: [...(((planif.conclusion as { deverrouillages?: unknown[] } | null)?.deverrouillages) ?? []), { le: new Date().toISOString(), parId: session.id, motif: p.data.motif }] };
    await prisma.auditPlanification.updateMany({ where: { id: planif.id, cabinetId: session.cabinetId }, data: { verrouilleLe: null, verrouilleParId: null, signatures: signatures.filter((s) => s.niveau === "PREPARATION"), conclusion: conclusion as object } });
    await AuditService.log({ action: "UPDATE", entity: "AUDIT_DOSSIER", entityId: missionId, newValue: { deverrouille: true, motif: p.data.motif }, details: `Dossier d'audit déverrouillé par ${session.name} : ${p.data.motif}` });
    return NextResponse.json({ ok: true });
  }

  if (planif.verrouilleLe) return NextResponse.json({ error: "Dossier déjà signé et verrouillé." }, { status: 409 });
  const bloquants = etat.bloquants[p.data.niveau];
  if (bloquants.length) return NextResponse.json({ error: bloquants.join(" "), bloquants }, { status: 409 });
  const u = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { firstName: true, lastName: true, email: true } });
  const nouvelle: Signature = { niveau: p.data.niveau, parId: session.id, parNom: [u?.firstName, u?.lastName].filter(Boolean).join(" ") || u?.email || session.name, le: new Date().toISOString() };
  const verrouiller = p.data.niveau === "SIGNATURE";
  await prisma.auditPlanification.updateMany({ where: { id: planif.id, cabinetId: session.cabinetId, verrouilleLe: null }, data: { signatures: [...signatures, nouvelle], ...(verrouiller ? { verrouilleLe: new Date(), verrouilleParId: session.id } : {}) } });
  await AuditService.log({ action: "VALIDATE", entity: "AUDIT_DOSSIER", entityId: missionId, newValue: nouvelle, details: `Dossier d'audit ${p.data.niveau === "SIGNATURE" ? "signé et verrouillé" : p.data.niveau === "REVUE" ? "revu" : "préparé"} par ${nouvelle.parNom}.` });
  return NextResponse.json({ ok: true, verrouille: verrouiller });
}
