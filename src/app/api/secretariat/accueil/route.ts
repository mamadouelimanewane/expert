import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { etatAccueil, messageBienvenue } from "@/lib/secretariat/accueil";
import { constatsAccueil } from "@/lib/secretariat/accueil-serveur";
import { urlPortailClient } from "@/lib/portail/lien";
import { nomClient } from "@/lib/financement/serveur";

// GET : parcours d'accueil en cours et nouveaux clients (90 derniers jours) qui n'en ont pas encore.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const cabinetId = session.cabinetId;
  const parcours = await prisma.parcoursAccueil.findMany({ where: { cabinetId }, orderBy: { createdAt: "desc" }, take: 300 });
  const ids = parcours.map((p) => p.clientId);
  const [clients, nouveaux, constats, cabinet, moi] = await Promise.all([
    prisma.client.findMany({ where: { cabinetId, id: { in: ids } }, select: { id: true, companyName: true, firstName: true, lastName: true, portalEnabled: true, portalToken: true } }),
    prisma.client.findMany({ where: { cabinetId, isActive: true, createdAt: { gte: new Date(Date.now() - 90 * 86_400_000) }, id: { notIn: ids } }, select: { id: true, companyName: true, firstName: true, lastName: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 50 }),
    constatsAccueil(cabinetId, ids),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true } }),
    prismaSystem.user.findUnique({ where: { id: session.id }, select: { firstName: true, lastName: true } }),
  ]);
  const parId = new Map(clients.map((c) => [c.id, c]));
  return NextResponse.json({
    nouveaux: nouveaux.map((c) => ({ id: c.id, nom: nomClient(c), creeLe: c.createdAt })),
    parcours: parcours.map((p) => {
      const c = parId.get(p.clientId);
      const faites = (p.etapes && typeof p.etapes === "object" ? p.etapes : {}) as Record<string, { faitLe: string }>;
      const etat = etatAccueil(faites, constats.get(p.clientId) ?? {});
      return {
        id: p.id, clientId: p.clientId, client: c ? nomClient(c) : "Client", statut: etat.termine ? "TERMINE" : p.statut, creeLe: p.createdAt, ...etat,
        bienvenue: messageBienvenue({ client: c ? nomClient(c) : "", cabinet: cabinet?.nom ?? "", interlocuteur: [moi?.firstName, moi?.lastName].filter(Boolean).join(" ") || "votre expert-comptable", lienPortail: c?.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null }),
      };
    }),
  });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Client invalide." }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: p.data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existant = await prisma.parcoursAccueil.findFirst({ where: { cabinetId: session.cabinetId, clientId: p.data.clientId }, select: { id: true } });
  if (existant) return NextResponse.json({ id: existant.id });
  const c = await prisma.parcoursAccueil.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, etapes: {}, creeParId: session.id } });
  return NextResponse.json({ id: c.id }, { status: 201 });
}
