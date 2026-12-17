import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prismaSystem } from "@/lib/prisma";

const patchCabinetSchema = z.object({
  plan: z.enum(["STARTER", "PRO", "PREMIUM", "ENTERPRISE"]).optional(),
  statut: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"]).optional(),
  prolongerEssaiJours: z.number().int().min(1).max(365).optional(),
});

const LIMITES_PAR_PLAN: Record<"STARTER" | "PRO" | "PREMIUM" | "ENTERPRISE", { dossiers: number; collabs: number }> = {
  STARTER: { dossiers: 25, collabs: 2 },
  PRO: { dossiers: 150, collabs: 10 },
  PREMIUM: { dossiers: 400, collabs: 25 },
  ENTERPRISE: { dossiers: 1000, collabs: 50 },
};

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role?: string } | undefined)?.role !== "ADMIN") {
    return NextResponse.json({ error: "Réservé aux administrateurs." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    return NextResponse.json({ error: "Identifiant de cabinet invalide." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = patchCabinetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paramètres invalides." },
        { status: 400 }
      );
    }

    const existant = await prismaSystem.cabinet.findUnique({ where: { id } });
    if (!existant) {
      return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
    }

    const data: Record<string, any> = {};
    if (parsed.data.plan) {
      data.plan = parsed.data.plan;
      data.maxDossiers = LIMITES_PAR_PLAN[parsed.data.plan].dossiers;
      data.maxCollaborateurs = LIMITES_PAR_PLAN[parsed.data.plan].collabs;
    }
    if (parsed.data.statut) {
      data.statut = parsed.data.statut;
      if (parsed.data.statut === "ACTIVE" && !existant.lastPaidAt) {
        data.lastPaidAt = new Date();
        data.lastPaidMonths = 1;
      }
    }
    if (parsed.data.prolongerEssaiJours) {
      const base = existant.trialExpiresAt && existant.trialExpiresAt > new Date()
        ? existant.trialExpiresAt.getTime()
        : Date.now();
      data.trialExpiresAt = new Date(base + parsed.data.prolongerEssaiJours * 86_400_000);
      data.statut = "TRIAL";
    }

    const updated = await prismaSystem.cabinet.update({
      where: { id },
      data,
      include: { _count: { select: { users: true } } },
    });

    return NextResponse.json({
      cabinet: {
        id: updated.id,
        slug: updated.slug,
        nom: updated.nom,
        plan: updated.plan,
        statut: updated.statut,
        pays: updated.pays,
        trialExpiresAt: updated.trialExpiresAt,
        lastPaidAt: updated.lastPaidAt,
        lastPaidMonths: updated.lastPaidMonths,
        maxDossiers: updated.maxDossiers,
        maxCollaborateurs: updated.maxCollaborateurs,
        utilisateurs: updated._count.users,
        createdAt: updated.createdAt,
      },
    });
  } catch (error) {
    console.error("[PATCH /api/admin/cabinets/[id]] Error:", error);
    return NextResponse.json({ error: "Erreur lors de la mise à jour du cabinet." }, { status: 500 });
  }
}
