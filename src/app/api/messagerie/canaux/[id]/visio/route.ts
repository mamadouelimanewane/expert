import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { canalVisible, formaterMessage, publierMessage } from "@/lib/messagerie/serveur";
import { accesSalle, configVisio, nouvelleSalle } from "@/lib/visio/jitsi";

type Params = { params: Promise<{ id: string }> };

// GET  : mode de visio configuré (public, JaaS, auto-hébergé).
// POST : lance une visio dans la conversation. Un message « Rejoindre » est
//        publié ; dans une conversation client, le client le voit sur son portail.

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  return NextResponse.json(configVisio());
}

export async function POST(_request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const { id } = await params;
  const canal = await canalVisible(cabinetId, id, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  if (canal.archive) return NextResponse.json({ error: "Conversation archivée." }, { status: 409 });

  const salle = nouvelleSalle();
  const config = configVisio();
  const nom = session.name || "Un collaborateur";
  const message = await publierMessage({
    cabinetId, canal, auteur: { type: "STAFF", id: session.id, nom },
    contenu: `📹 ${nom} a lancé une visioconférence. Cliquez sur « Rejoindre » pour y participer.`,
    visio: { salle, mode: config.mode },
  });
  const user = await prismaSystem.user.findFirst({ where: { id: session.id, cabinetId }, select: { email: true } });
  return NextResponse.json({
    message: formaterMessage(message),
    acces: accesSalle(salle, { id: session.id, nom, email: user?.email ?? session.email, moderateur: true }),
  }, { status: 201 });
}
