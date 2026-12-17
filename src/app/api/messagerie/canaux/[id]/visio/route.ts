import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { canalVisible, formaterMessage, publierMessage } from "@/lib/messagerie/serveur";
import { accesSalleSur, configVisio, nouvelleSalle } from "@/lib/visio/jitsi";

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
  const user = await prismaSystem.user.findFirst({ where: { id: session.id, cabinetId }, select: { email: true } });
  // Le jeton est signé AVANT de publier le message : une clé mal configurée ne laisse pas de lien mort dans la conversation.
  const acces = accesSalleSur(salle, { id: session.id, nom, email: user?.email ?? session.email, moderateur: true });
  if (!acces.ok) return NextResponse.json({ error: acces.erreur }, { status: 503 });
  const message = await publierMessage({
    cabinetId, canal, auteur: { type: "STAFF", id: session.id, nom },
    contenu: `📹 ${nom} a lancé une visioconférence. Cliquez sur « Rejoindre » pour y participer.`,
    visio: { salle, mode: config.mode },
  });
  return NextResponse.json({ message: formaterMessage(message), acces: acces.acces }, { status: 201 });
}
