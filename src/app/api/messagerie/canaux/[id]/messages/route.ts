import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { MAX_PIECES_JOINTES, validerContenu } from "@/lib/messagerie/regles";
import { canalVisible, formaterMessage, marquerLu, publierMessage, type PieceJointe } from "@/lib/messagerie/serveur";

type Params = { params: Promise<{ id: string }> };

// GET  ?fil=<messageId>  : réponses d'un fil ; sinon le fil principal.
//      ?apres=<ISO>      : seulement les messages plus récents (rafraîchissement).
//      ?avant=<ISO>      : page plus ancienne.
// POST { contenu, parentId?, interne?, piecesJointes? }

const PAGE = 60;

export async function GET(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const { id } = await params;
  const canal = await canalVisible(cabinetId, id, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });

  const maintenant = new Date(); // pris avant la lecture : aucun message ne passe entre deux rafraîchissements
  const url = new URL(request.url);
  const fil = url.searchParams.get("fil");
  const apres = url.searchParams.get("apres");
  const avant = url.searchParams.get("avant");
  const date = (x: string | null) => (x && !Number.isNaN(Date.parse(x)) ? new Date(x) : null);
  const where: Record<string, unknown> = { cabinetId, canalId: canal.id, parentId: fil && /^[a-f0-9]{24}$/i.test(fil) ? fil : null };
  if (date(apres)) { where.majAt = { gt: date(apres) }; delete where.parentId; if (fil && /^[a-f0-9]{24}$/i.test(fil)) where.OR = [{ parentId: fil }, { id: fil }]; }
  else if (date(avant)) where.createdAt = { lt: date(avant) };

  const lignes = await prismaSystem.messageCanal.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE });
  if (!fil) await marquerLu(cabinetId, canal.id, session.id);

  return NextResponse.json({
    canal: { id: canal.id, type: canal.type, nom: canal.nom, description: canal.description, prive: canal.prive, membresIds: canal.membresIds, clientId: canal.clientId, createdById: canal.createdById },
    messages: lignes.reverse().map(formaterMessage),
    plusAnciens: lignes.length === PAGE,
    serveurAt: maintenant.toISOString(),
  });
}

export async function POST(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const { id } = await params;
  const canal = await canalVisible(cabinetId, id, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  if (canal.archive) return NextResponse.json({ error: "Conversation archivée." }, { status: 409 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const pj = Array.isArray(body?.piecesJointes) ? body!.piecesJointes.slice(0, MAX_PIECES_JOINTES) : [];
  const ids = pj.map((p) => (p && typeof p === "object" ? (p as { documentId?: unknown }).documentId : null)).filter((x): x is string => typeof x === "string" && /^[a-f0-9]{24}$/i.test(x));
  // Les pièces jointes doivent être des documents du cabinet, et pour une conversation client, de ce client.
  const docs = ids.length ? await prismaSystem.document.findMany({
    where: { cabinetId, id: { in: ids }, ...(canal.type === "CLIENT" ? { clientId: canal.clientId } : {}) },
    select: { id: true, originalName: true, mimeType: true, fileSize: true },
  }) : [];
  const piecesJointes: PieceJointe[] = docs.map((d: { id: string; originalName: string; mimeType: string; fileSize: number }) => ({ documentId: d.id, nom: d.originalName, mimeType: d.mimeType, taille: d.fileSize }));

  const v = validerContenu(body?.contenu ?? (piecesJointes.length ? "📎 Pièce jointe" : ""));
  if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });

  const message = await publierMessage({
    cabinetId, canal, auteur: { type: "STAFF", id: session.id, nom: session.name || "Collaborateur" }, contenu: v.contenu,
    parentId: typeof body?.parentId === "string" ? body.parentId : null, interne: body?.interne === true, piecesJointes,
  });
  return NextResponse.json({ message: formaterMessage(message) }, { status: 201 });
}
