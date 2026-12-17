import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { EMOJIS_REACTION, basculerReaction, validerContenu } from "@/lib/messagerie/regles";
import { canalVisible, formaterMessage } from "@/lib/messagerie/serveur";

type Params = { params: Promise<{ id: string }> };

// PATCH { contenu }  : modifier son propre message.
// PATCH { reaction } : ajouter / retirer une réaction.
// DELETE             : supprimer son propre message (l'emplacement reste, le texte disparaît).

async function charger(cabinetId: string, id: string, userId: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  const message = await prismaSystem.messageCanal.findFirst({ where: { id, cabinetId } });
  if (!message) return null;
  const canal = await canalVisible(cabinetId, message.canalId, userId);
  return canal ? message : null;
}

export async function PATCH(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const message = await charger(session.cabinetId!, id, session.id);
  if (!message || message.supprimeAt) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (typeof body.reaction === "string") {
    if (!(EMOJIS_REACTION as readonly string[]).includes(body.reaction)) return NextResponse.json({ error: "Réaction inconnue." }, { status: 400 });
    const maj = await prismaSystem.messageCanal.update({ where: { id: message.id }, data: { reactions: basculerReaction(message.reactions, body.reaction, session.id) } });
    return NextResponse.json({ message: formaterMessage(maj) });
  }

  if (message.auteurId !== session.id) return NextResponse.json({ error: "Vous ne pouvez modifier que vos propres messages." }, { status: 403 });
  const v = validerContenu(body.contenu);
  if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });
  const maj = await prismaSystem.messageCanal.update({ where: { id: message.id }, data: { contenu: v.contenu, modifieAt: new Date() } });
  return NextResponse.json({ message: formaterMessage(maj) });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const message = await charger(session.cabinetId!, id, session.id);
  if (!message || message.supprimeAt) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  if (message.auteurId !== session.id) return NextResponse.json({ error: "Vous ne pouvez supprimer que vos propres messages." }, { status: 403 });
  await prismaSystem.messageCanal.update({ where: { id: message.id }, data: { supprimeAt: new Date() } });
  return NextResponse.json({ ok: true });
}
