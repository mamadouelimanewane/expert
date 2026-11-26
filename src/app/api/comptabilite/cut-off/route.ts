import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  auditerEtTraiterCutOff,
  type ContexteCutOffInput,
} from "@/lib/ohada/audit-cut-off";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { contexte?: ContexteCutOffInput };
    if (!body || !body.contexte || !Array.isArray(body.contexte.lignes)) {
      return NextResponse.json(
        { error: "Paramètres de contexte d'audit du cut-off invalides" },
        { status: 400 }
      );
    }

    const bilan = auditerEtTraiterCutOff(body.contexte);
    return NextResponse.json(bilan);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
