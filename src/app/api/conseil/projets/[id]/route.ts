import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { calculerBusinessPlan, scenarios, sensibilites } from "@/lib/conseil/business-plan";
import { hypothesesSchema, lireHypotheses, redactionSchema, STATUTS_PROJET } from "@/lib/conseil/business-plan-schema";

type Params = { params: Promise<{ id: string }> };
const ECRITURE = ["ADMIN", "EXPERT", "COLLABORATOR"] as const;

// GET : projet, calcul du modèle financier, scénarios et sensibilités.
export async function GET(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const projet = await prisma.projetConseil.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const client = projet.clientId ? await prisma.client.findFirst({ where: { id: projet.clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } }) : null;
  const h = lireHypotheses(projet.hypotheses, projet.pays);
  return NextResponse.json({
    projet: { ...projet, hypotheses: h, client: client ? { id: client.id, nom: client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") } : null },
    resultat: calculerBusinessPlan(h), scenarios: scenarios(h), sensibilites: sensibilites(h),
  });
}

const maj = z.object({
  nom: z.string().trim().min(1).max(160).optional(),
  secteur: z.string().trim().max(120).nullable().optional(),
  pays: z.string().trim().min(2).max(3).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  statut: z.enum(STATUTS_PROJET).optional(),
  porteur: z.object({ nom: z.string().trim().max(160), email: z.string().trim().max(160), telephone: z.string().trim().max(60) }).optional(),
  hypotheses: hypothesesSchema.optional(),
  redaction: redactionSchema.optional(),
});

// PUT : mise à jour partielle (informations, statut, hypothèses, sections rédigées).
export async function PUT(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(ECRITURE);
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = maj.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const { pays, ...reste } = p.data;
  const r = await prisma.projetConseil.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ...reste, ...(pays ? { pays: pays.toUpperCase() } : {}) } });
  if (!r.count) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
