import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prismaSystem } from "@/lib/prisma";

// ============================================================
// GET & POST /api/admin/cabinets
//
// Gestion super-admin SaaS de tous les cabinets inscrits.
// Réservé exclusivement aux utilisateurs ayant le rôle ADMIN.
// ============================================================

const createCabinetSchema = z.object({
  nom: z.string().trim().min(2, "Nom du cabinet requis (2 caractères min.)"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Le slug doit contenir uniquement des minuscules, chiffres et tirets"),
  plan: z.enum(["STARTER", "PRO", "PREMIUM", "ENTERPRISE"]).default("STARTER"),
  statut: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"]).default("TRIAL"),
  pays: z.string().trim().min(2).max(5).default("SN"),
  phone: z.string().trim().optional(),
});

const LIMITES_PAR_PLAN: Record<"STARTER" | "PRO" | "PREMIUM" | "ENTERPRISE", { dossiers: number; collabs: number }> = {
  STARTER: { dossiers: 25, collabs: 2 },
  PRO: { dossiers: 150, collabs: 10 },
  PREMIUM: { dossiers: 400, collabs: 25 },
  ENTERPRISE: { dossiers: 1000, collabs: 50 },
};

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role?: string } | undefined)?.role !== "ADMIN") {
    return NextResponse.json({ error: "Réservé aux administrateurs." }, { status: 403 });
  }

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = Math.min(100, parseInt(url.searchParams.get("limit") || "20", 10));
  const skip = (page - 1) * limit;

  const [total, cabinets] = await Promise.all([
    prismaSystem.cabinet.count(),
    prismaSystem.cabinet.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { users: true } },
      },
    }),
  ]);

  return NextResponse.json({
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
    cabinets: cabinets.map((c) => ({
      id: c.id,
      slug: c.slug,
      nom: c.nom,
      plan: c.plan,
      statut: c.statut,
      pays: c.pays,
      trialExpiresAt: c.trialExpiresAt,
      lastPaidAt: c.lastPaidAt,
      lastPaidMonths: c.lastPaidMonths,
      maxDossiers: c.maxDossiers,
      maxCollaborateurs: c.maxCollaborateurs,
      utilisateurs: c._count.users,
      createdAt: c.createdAt,
    })),
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as { role?: string } | undefined)?.role !== "ADMIN") {
    return NextResponse.json({ error: "Réservé aux administrateurs." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createCabinetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const { nom, slug, plan, statut, pays, phone } = parsed.data;
    const existant = await prismaSystem.cabinet.findUnique({ where: { slug } });
    if (existant) {
      return NextResponse.json({ error: "Ce slug de cabinet existe déjà." }, { status: 409 });
    }

    const limites = LIMITES_PAR_PLAN[plan];
    const trialExpiresAt = statut === "TRIAL" ? new Date(Date.now() + 30 * 86_400_000) : null;

    const cabinet = await prismaSystem.cabinet.create({
      data: {
        nom,
        slug,
        plan,
        statut,
        pays: pays.toUpperCase(),
        phone: phone || null,
        maxDossiers: limites.dossiers,
        maxCollaborateurs: limites.collabs,
        trialExpiresAt,
      },
      include: { _count: { select: { users: true } } },
    });

    return NextResponse.json(
      {
        cabinet: {
          id: cabinet.id,
          slug: cabinet.slug,
          nom: cabinet.nom,
          plan: cabinet.plan,
          statut: cabinet.statut,
          pays: cabinet.pays,
          trialExpiresAt: cabinet.trialExpiresAt,
          lastPaidAt: cabinet.lastPaidAt,
          lastPaidMonths: cabinet.lastPaidMonths,
          maxDossiers: cabinet.maxDossiers,
          maxCollaborateurs: cabinet.maxCollaborateurs,
          utilisateurs: cabinet._count.users,
          createdAt: cabinet.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/admin/cabinets] Error:", error);
    return NextResponse.json({ error: "Erreur lors de la création du cabinet." }, { status: 500 });
  }
}
