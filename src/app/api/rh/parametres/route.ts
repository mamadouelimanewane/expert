import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { parametresRHSchema, tauxCongesSuggere } from "@/lib/rh/parametres";
import { chargerParametres, enregistrerParametres, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";
import prisma from "@/lib/prisma";

// GET : paramètres RH. La direction voit tout ; les autres collaborateurs, seulement ce qui sert aux congés.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const direction = estDirection(session, p);
  const cab = await prisma.cabinet.findFirst({ where: { id: session.cabinetId ?? "" }, select: { pays: true } });
  const suggestion = tauxCongesSuggere(cab?.pays ?? "SN");
  if (!direction) return NextResponse.json({ direction, parametres: { typesAbsence: p.typesAbsence, joursOuvrables: p.joursOuvrables, joursFeries: p.joursFeries, periodesBloquees: p.periodesBloquees, joursCongesParMois: p.joursCongesParMois }, suggestion, moi: session.id });
  const personnel = await personnelDuCabinet(session.cabinetId);
  return NextResponse.json({ direction, parametres: p, suggestion, personnel, moi: session.id, pays: cab?.pays ?? "SN" });
}

// PUT : enregistre les paramètres (direction uniquement), avec trace d'audit.
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const avant = await chargerParametres(session.cabinetId);
  if (!estDirection(session, avant)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = parametresRHSchema.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  // Un associé ne peut pas se retirer lui-même de la liste s'il n'est pas administrateur (sinon il perd l'accès).
  if (session.role !== "ADMIN" && !r.data.associes.includes(session.id)) return NextResponse.json({ error: "Vous ne pouvez pas vous retirer vous-même des associés." }, { status: 400 });
  const personnel = new Set((await personnelDuCabinet(session.cabinetId)).map((u) => u.id));
  if (r.data.associes.some((id) => !personnel.has(id))) return NextResponse.json({ error: "Associé inconnu dans ce cabinet." }, { status: 400 });
  if (r.data.dossierInterneId && !(await prisma.client.findFirst({ where: { id: r.data.dossierInterneId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Dossier interne introuvable." }, { status: 400 });
  await enregistrerParametres(session.cabinetId, r.data);
  await AuditService.log({ action: "UPDATE", entity: "PARAMETRES_RH", entityId: session.cabinetId ?? undefined, oldValue: avant, newValue: r.data, details: "Paramètres RH du cabinet modifiés" });
  return NextResponse.json({ parametres: r.data });
}
