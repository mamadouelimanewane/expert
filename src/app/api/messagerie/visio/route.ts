import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { canalVisible } from "@/lib/messagerie/serveur";
import { accesSalleSur, salleValide } from "@/lib/visio/jitsi";

// GET ?message=<id> : accès d'un collaborateur à la visio lancée dans ce message
// (il en est modérateur). Le message doit appartenir à une conversation qu'il voit.

export async function GET(request: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const id = new URL(request.url).searchParams.get("message") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Visio introuvable." }, { status: 404 });
  const message = await prismaSystem.messageCanal.findFirst({ where: { id, cabinetId }, select: { canalId: true, visio: true, supprimeAt: true } });
  const salle = (message?.visio as { salle?: unknown } | null)?.salle;
  if (!message || message.supprimeAt || !salleValide(salle) || !(await canalVisible(cabinetId, message.canalId, session.id))) {
    return NextResponse.json({ error: "Visio introuvable." }, { status: 404 });
  }
  const acces = accesSalleSur(salle, { id: session.id, nom: session.name || "Collaborateur", email: session.email, moderateur: true });
  return acces.ok ? NextResponse.json({ acces: acces.acces }) : NextResponse.json({ error: acces.erreur }, { status: 503 });
}
