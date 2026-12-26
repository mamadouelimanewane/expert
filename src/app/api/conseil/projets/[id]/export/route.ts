import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { calculerBusinessPlan } from "@/lib/conseil/business-plan";
import { lireHypotheses } from "@/lib/conseil/business-plan-schema";
import { classeurBusinessPlan } from "@/lib/conseil/business-plan-classeur";

type Params = { params: Promise<{ id: string }> };

// GET : business plan en classeur Excel.
export async function GET(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const projet = await prisma.projetConseil.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const client = projet.clientId ? await prisma.client.findFirst({ where: { id: projet.clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }) : null;
  const pour = client ? client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") : (projet.porteur as { nom?: string } | null)?.nom || "Porteur de projet";
  const h = lireHypotheses(projet.hypotheses, projet.pays);
  const fichier = classeurBusinessPlan(projet.nom, pour, h, calculerBusinessPlan(h));
  return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="business-plan.xlsx"` } });
}
