import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

const pieceSchema = z.object({
  id: z.string(),
  cycle: z.string(),
  libelle: z.string(),
  responsable: z.enum(["CLIENT", "CABINET"]),
  echeance: z.string(),
  statut: z.enum(["ATTENTE_CLIENT", "RECUE_PORTAIL", "VALIDEE_EXPERT"]),
});

const putSchema = z.object({
  clientId: z.string().regex(OBJECT_ID_RE, "clientId MongoDB invalide"),
  exercice: z.number().int().min(2020).max(2035).default(2025),
  pieces: z.array(pieceSchema),
  clotureVerrouillee: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const { denied } = await requireStaff();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId") || "";
  const exercice = Number(searchParams.get("exercice") || "2025");

  if (!OBJECT_ID_RE.test(clientId)) {
    return NextResponse.json({ found: false, source: "demo" });
  }

  try {
    const type = `CLOTURE_COLLABORATIVE_${exercice}`;
    const wp = await prisma.workPaper.findUnique({
      where: { clientId_type: { clientId, type } },
    });

    if (!wp) {
      return NextResponse.json({ found: false, source: "initial" });
    }

    return NextResponse.json({
      found: true,
      source: "mongodb",
      updatedAt: wp.updatedAt,
      data: wp.data,
    });
  } catch (err) {
    console.error("[GET /api/comptabilite/cloture-collaborative]", err);
    return NextResponse.json({ error: "Erreur lecture clôture" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const { denied, session } = await requireStaff();
  if (denied) return denied;

  try {
    const body = await req.json();
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload invalide" }, { status: 400 });
    }

    const { clientId, exercice, pieces, clotureVerrouillee } = parsed.data;
    const type = `CLOTURE_COLLABORATIVE_${exercice}`;
    const payload = {
      pieces,
      clotureVerrouillee,
      updatedBy: session?.email || "staff",
    };

    const saved = await prisma.workPaper.upsert({
      where: { clientId_type: { clientId, type } },
      create: {
        clientId,
        type,
        data: payload as any,
      },
      update: {
        data: payload as any,
      },
    });

    return NextResponse.json({
      saved: true,
      source: "mongodb",
      updatedAt: saved.updatedAt,
    });
  } catch (err) {
    console.error("[PUT /api/comptabilite/cloture-collaborative]", err);
    return NextResponse.json({ error: "Erreur sauvegarde clôture" }, { status: 500 });
  }
}
