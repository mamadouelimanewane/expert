import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

const entrySchema = z.object({
  date: z.string(),
  libelle: z.string().min(1),
  montant: z.number().positive(),
  type: z.enum(["DEBIT", "CREDIT"]),
  compteSuggere: z.string().min(3),
  intituleSuggere: z.string(),
  contrepartie: z.string().min(3),
  intituleContrepartie: z.string(),
  confiance: z.number().min(0).max(1),
  justification: z.string().optional(),
});

const postSchema = z.object({
  clientId: z.string().regex(OBJECT_ID_RE, "clientId invalide"),
  businessName: z.string().default("Client Cabinet"),
  entries: z.array(entrySchema).min(1),
});

export async function GET(req: NextRequest) {
  const { denied } = await requireStaff();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId") || "";
  if (!OBJECT_ID_RE.test(clientId)) {
    return NextResponse.json({ entries: [], source: "demo" });
  }

  try {
    const rows = await prisma.tpeJournal.findMany({
      where: { clientId, source: "AUTO_IMPUTATION" },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ entries: rows, source: "mongodb" });
  } catch (err) {
    console.error("[GET /api/comptabilite/auto-imputation]", err);
    return NextResponse.json({ error: "Erreur lecture écritures" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { denied, session } = await requireStaff();
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides" },
        { status: 400 }
      );
    }

    const { clientId, businessName, entries } = parsed.data;
    const now = new Date();
    const periode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const created = await prisma.tpeJournal.createMany({
      data: entries.map((e) => ({
        clientId,
        businessName,
        periode,
        date: e.date,
        libelle: e.libelle,
        entree: e.type === "CREDIT" ? e.montant : 0,
        sortie: e.type === "DEBIT" ? e.montant : 0,
        source: "AUTO_IMPUTATION",
        confidenceScore: e.confiance,
        imputationNote: e.justification || "Auto-imputation IA SYSCOHADA",
        debitCompte: e.compteSuggere,
        debitIntitule: e.intituleSuggere,
        creditCompte: e.contrepartie,
        creditIntitule: e.intituleContrepartie,
        montant: e.montant,
        status: "APPROVED",
        approvedAt: now,
        approvedById: OBJECT_ID_RE.test(session?.id ?? "") ? session.id : undefined,
      })),
    });

    return NextResponse.json({
      savedCount: created.count,
      source: "mongodb",
      periode,
    });
  } catch (err) {
    console.error("[POST /api/comptabilite/auto-imputation]", err);
    return NextResponse.json({ error: "Erreur enregistrement écritures" }, { status: 500 });
  }
}
