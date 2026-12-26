import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { hypothesesVierges } from "@/lib/conseil/business-plan";

const ECRITURE = ["ADMIN", "EXPERT", "COLLABORATOR"] as const;

// GET : projets du cabinet (Études & Business plans).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const projets = await prisma.projetConseil.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" }, take: 500, select: { id: true, nom: true, secteur: true, pays: true, statut: true, clientId: true, porteur: true, updatedAt: true } });
  const ids = [...new Set(projets.map((p) => p.clientId).filter((x): x is string => !!x))];
  const clients = ids.length ? await prisma.client.findMany({ where: { id: { in: ids }, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } }) : [];
  const noms = new Map(clients.map((c) => [c.id, c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ")]));
  return NextResponse.json({ projets: projets.map((p) => ({ ...p, pour: p.clientId ? noms.get(p.clientId) ?? "Client" : (p.porteur as { nom?: string } | null)?.nom ?? "Porteur de projet" })) });
}

const creation = z.object({
  nom: z.string().trim().min(1).max(160),
  clientId: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  porteur: z.object({ nom: z.string().trim().min(1).max(160), email: z.string().trim().max(160).optional().default(""), telephone: z.string().trim().max(60).optional().default("") }).optional(),
  secteur: z.string().trim().max(120).optional(),
  pays: z.string().trim().min(2).max(3).optional(),
  description: z.string().trim().max(2000).optional(),
});

// POST : nouveau projet, pour un client du cabinet ou un porteur de projet hors clientèle.
export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(ECRITURE);
  if (denied) return denied;
  const p = creation.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!b.clientId && !b.porteur) return NextResponse.json({ error: "Choisissez un client du cabinet ou indiquez le porteur du projet." }, { status: 400 });
  let pays = b.pays?.toUpperCase();
  if (b.clientId) {
    const c = await prisma.client.findFirst({ where: { id: b.clientId, cabinetId: session.cabinetId }, select: { country: true } });
    if (!c) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    pays = pays || c.country;
  }
  pays = pays || "SN";
  const projet = await prisma.projetConseil.create({ data: {
    cabinetId: session.cabinetId, clientId: b.clientId ?? null, porteur: b.clientId ? undefined : b.porteur, nom: b.nom, secteur: b.secteur || null, pays, description: b.description || null,
    hypotheses: hypothesesVierges(new Date().getUTCFullYear() + 1, pays), redaction: {}, creeParId: session.id,
  } });
  return NextResponse.json({ projet: { id: projet.id } }, { status: 201 });
}
