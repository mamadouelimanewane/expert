import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerDossier, type Sections } from "@/lib/cac/dossier-config";
import { clientsSousMandat, erreurZod, nomsClients } from "@/lib/cac/serveur";
import { clientDuCabinet } from "@/lib/financement/serveur";

// GET : dossiers annuels du cabinet avec leur avancement, et mandats actifs pour en ouvrir un.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [dossiers, mandats] = await Promise.all([
    prisma.dossierCac.findMany({ where: { cabinetId: session.cabinetId }, orderBy: [{ exercice: "desc" }, { updatedAt: "desc" }], take: 1000 }),
    clientsSousMandat(session.cabinetId),
  ]);
  const noms = await nomsClients(session.cabinetId, dossiers.map((x) => x.clientId));
  return NextResponse.json({
    mandats: mandats.map((m) => ({ id: m.id, clientId: m.clientId, client: m.client, premierExercice: m.premierExercice, nbExercices: m.nbExercices })),
    dossiers: dossiers.map((x) => { const e = evaluerDossier((x.sections as Sections | null) ?? {}); return { id: x.id, clientId: x.clientId, client: noms.get(x.clientId) ?? "Client", exercice: x.exercice, statut: x.statut, updatedAt: x.updatedAt, commencees: e.commencees, total: e.total, bloquants: e.bloquants }; }),
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), exercice: z.number().int().min(2000).max(2100), mandatId: z.string().regex(/^[0-9a-f]{24}$/i).optional() });

// POST : ouvre le dossier d'un exercice (un par client et par exercice).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, p.data.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existe = await prisma.dossierCac.findFirst({ where: { cabinetId: session.cabinetId, clientId: p.data.clientId, exercice: p.data.exercice }, select: { id: true } });
  if (existe) return NextResponse.json({ dossier: existe, existant: true });
  const d = await prisma.dossierCac.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, mandatId: p.data.mandatId ?? null, exercice: p.data.exercice, sections: {}, creeParId: session.id } });
  return NextResponse.json({ dossier: d }, { status: 201 });
}
