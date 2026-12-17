import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { validerNomCanal } from "@/lib/messagerie/regles";
import { assurerCanalGeneral, canalClient, canalDirect, equipe, listerCanaux } from "@/lib/messagerie/serveur";

// GET  : conversations visibles (équipe, directs, clients) + annuaire du cabinet.
// POST : { type: "EQUIPE", nom, description?, prive?, membresIds? }
//        { type: "DIRECT", membresIds }
//        { type: "CLIENT", clientId }  → conversation partagée avec le portail du client.

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  await assurerCanalGeneral(cabinetId, session.id);
  const [canaux, membres] = await Promise.all([listerCanaux(cabinetId, session.id), equipe(cabinetId)]);
  return NextResponse.json({ moi: { id: session.id, nom: session.name, role: session.role }, canaux, equipe: membres });
}

export async function POST(request: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  const membres = await equipe(cabinetId);
  const idsValides = (x: unknown) => (Array.isArray(x) ? x.filter((id): id is string => typeof id === "string" && membres.some((m) => m.id === id)) : []);

  if (body.type === "DIRECT") {
    const ids = idsValides(body.membresIds).filter((id) => id !== session.id);
    if (ids.length === 0) return NextResponse.json({ error: "Choisissez au moins un collègue." }, { status: 400 });
    if (ids.length > 15) return NextResponse.json({ error: "15 participants au plus : créez plutôt un canal." }, { status: 400 });
    const canal = await canalDirect(cabinetId, ids, session.id);
    return NextResponse.json({ canalId: canal.id });
  }

  if (body.type === "CLIENT") {
    const clientId = typeof body.clientId === "string" && /^[a-f0-9]{24}$/i.test(body.clientId) ? body.clientId : "";
    const canal = clientId ? await canalClient(cabinetId, clientId, session.id) : null;
    if (!canal) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    return NextResponse.json({ canalId: canal.id });
  }

  if (body.type === "EQUIPE") {
    const v = validerNomCanal(body.nom);
    if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });
    const doublon = await prismaSystem.canal.findFirst({ where: { cabinetId, type: "EQUIPE", nom: v.nom, archive: false }, select: { id: true } });
    if (doublon) return NextResponse.json({ error: `Le canal #${v.nom} existe déjà.`, canalId: doublon.id }, { status: 409 });
    const prive = body.prive === true;
    const canal = await prismaSystem.canal.create({
      data: {
        cabinetId, type: "EQUIPE", nom: v.nom, prive,
        description: typeof body.description === "string" ? body.description.trim().slice(0, 300) || null : null,
        membresIds: prive ? [...new Set([...idsValides(body.membresIds), session.id])] : [],
        createdById: session.id,
      },
      select: { id: true },
    });
    return NextResponse.json({ canalId: canal.id }, { status: 201 });
  }

  return NextResponse.json({ error: "Type de conversation inconnu." }, { status: 400 });
}
