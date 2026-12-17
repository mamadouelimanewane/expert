import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { validerNomCanal } from "@/lib/messagerie/regles";
import { canalVisible, equipe } from "@/lib/messagerie/serveur";

type Params = { params: Promise<{ id: string }> };

// Modifier un canal : nom, description, membres (canal privé), archivage.
// Réservé à son créateur ou à un administrateur ; une conversation client ou
// directe ne peut qu'être archivée.

export async function PATCH(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const { id } = await params;
  const canal = await canalVisible(cabinetId, id, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  const responsable = canal.createdById === session.id || session.role === "ADMIN" || canal.type === "DIRECT";
  if (!responsable) return NextResponse.json({ error: "Seul le créateur du canal ou un administrateur peut le modifier." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  if (typeof body.archive === "boolean") data.archive = body.archive;
  if (canal.type === "EQUIPE") {
    if (body.nom !== undefined) {
      const v = validerNomCanal(body.nom);
      if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });
      data.nom = v.nom;
    }
    if (typeof body.description === "string") data.description = body.description.trim().slice(0, 300) || null;
    if (canal.prive && Array.isArray(body.membresIds)) {
      const membres = await equipe(cabinetId);
      const ids = body.membresIds.filter((x): x is string => typeof x === "string" && membres.some((m) => m.id === x));
      data.membresIds = [...new Set([...ids, session.id])];
    }
  }
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  await prismaSystem.canal.update({ where: { id: canal.id }, data });
  return NextResponse.json({ ok: true });
}
