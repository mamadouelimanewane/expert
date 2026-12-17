import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { accesSalleSur, salleValide } from "@/lib/visio/jitsi";

// GET ?message=<id> : accès du client à une visio lancée par le cabinet dans
// SA conversation (jamais une note interne, jamais la conversation d'un autre).

export async function GET(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("message") ?? "";
    const response = await withPortalClient(portalTokenFromRequest(req), async (client) => {
      if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Visio introuvable." }, { status: 404 });
      const cabinetId: string = client.cabinetId;
      const canal = await prismaSystem.canal.findFirst({ where: { cabinetId, clientId: client.id, type: "CLIENT" }, select: { id: true, nom: true } });
      const message = canal ? await prismaSystem.messageCanal.findFirst({ where: { id, cabinetId, canalId: canal.id, interne: false }, select: { visio: true, supprimeAt: true } }) : null;
      const salle = (message?.visio as { salle?: unknown } | null)?.salle;
      if (!canal || !message || message.supprimeAt || !salleValide(salle)) return NextResponse.json({ error: "Visio introuvable." }, { status: 404 });
      const acces = accesSalleSur(salle, { id: `client-${client.id}`, nom: canal.nom, email: client.email ?? null, moderateur: false });
      return acces.ok ? NextResponse.json({ acces: acces.acces }) : NextResponse.json({ error: "La visio est momentanément indisponible. Prévenez votre cabinet." }, { status: 503 });
    });
    return response ?? NextResponse.json({ error: "Portail introuvable ou désactivé" }, { status: 401 });
  } catch (error) {
    console.error("Erreur visio portail:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
