import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  optimiserDeductionsTVA,
  type ContexteTVAEntreprise,
} from "@/lib/ohada/prorata-tva-optimiseur";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { contexte?: ContexteTVAEntreprise };
    if (
      !body ||
      !body.contexte ||
      !body.contexte.chiffreAffairesProrata ||
      !Array.isArray(body.contexte.depenses)
    ) {
      return NextResponse.json(
        { error: "Paramètres de contexte de TVA et dépenses invalides" },
        { status: 400 }
      );
    }

    const bilan = optimiserDeductionsTVA(body.contexte);
    return NextResponse.json(bilan);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
