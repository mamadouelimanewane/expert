import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { chargerParametres, estDirection } from "@/lib/rh/serveur";

const corps = z.object({ action: z.enum(["VALIDER", "REFUSER", "ANNULER"]), commentaire: z.string().trim().max(500).optional() });

// PATCH : décision sur une demande (valideur paramétré) ou annulation (demandeur, ou direction).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Action invalide." }, { status: 400 });
  const d = await prisma.demandeConge.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  const p = await chargerParametres(session.cabinetId);
  const direction = estDirection(session, p);
  const { action, commentaire } = r.data;
  if (action === "ANNULER") {
    if (d.userId !== session.id && !direction) return NextResponse.json({ error: "Seul le demandeur ou la direction peut annuler." }, { status: 403 });
    if (!["DEMANDEE", "VALIDEE"].includes(d.statut)) return NextResponse.json({ error: "Cette demande ne peut plus être annulée." }, { status: 400 });
    if (d.statut === "VALIDEE" && d.debut <= new Date() && !direction) return NextResponse.json({ error: "Congé déjà commencé : l'annulation revient à la direction." }, { status: 403 });
  } else {
    if (d.statut !== "DEMANDEE") return NextResponse.json({ error: "Demande déjà traitée." }, { status: 400 });
    const peut = p.validationConges === "ADMIN" ? session.role === "ADMIN" : p.validationConges === "RESPONSABLE" ? p.responsables[d.userId] === session.id || direction : direction;
    if (!peut) return NextResponse.json({ error: "Vous n'êtes pas valideur de cette demande." }, { status: 403 });
    const autresValideurs = p.associes.filter((a) => a !== session.id).length > 0 || (p.validationConges === "RESPONSABLE" && !!p.responsables[d.userId] && p.responsables[d.userId] !== session.id);
    if (d.userId === session.id && autresValideurs) return NextResponse.json({ error: "Votre propre demande doit être validée par une autre personne." }, { status: 403 });
  }
  const statut = action === "VALIDER" ? "VALIDEE" : action === "REFUSER" ? "REFUSEE" : "ANNULEE";
  const maj = await prisma.demandeConge.update({ where: { id }, data: { statut, decisionPar: session.id, decisionLe: new Date(), commentaire: commentaire ?? d.commentaire } });
  await AuditService.log({ action: "UPDATE", entity: "DEMANDE_CONGE", entityId: id, oldValue: { statut: d.statut }, newValue: { statut, commentaire }, details: `Congé ${statut.toLowerCase()}` });
  return NextResponse.json({ demande: maj });
}
