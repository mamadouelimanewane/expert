import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";

const PORTEES = ["DOSSIER", "PORTEFEUILLE", "CABINET"];
const FREQUENCES = ["MANUELLE", "MENSUELLE"];


// Agents écrits par le cabinet en langage courant.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const agents = await prismaSystem.agentPersonnalise.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" }, take: 100 });
  return NextResponse.json({ agents });
}

// POST { nom, description?, consignes, portee, frequence }
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const nom = String(b?.nom ?? "").trim().slice(0, 80);
  const consignes = String(b?.consignes ?? "").trim().slice(0, 6000);
  if (!session.cabinetId || !nom || consignes.length < 20) return NextResponse.json({ error: "Un nom et des consignes (20 caractères au moins) sont requis." }, { status: 400 });
  const agent = await prismaSystem.agentPersonnalise.create({
    data: {
      cabinetId: session.cabinetId, nom, consignes, description: b?.description ? String(b.description).slice(0, 300) : null,
      portee: PORTEES.includes(String(b?.portee)) ? String(b?.portee) : "DOSSIER", frequence: FREQUENCES.includes(String(b?.frequence)) ? String(b?.frequence) : "MANUELLE",
      actif: true, creeParId: session.id, dernierLancementAt: null,
    },
  });
  return NextResponse.json({ agent }, { status: 201 });
}
