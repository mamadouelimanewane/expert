import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  vérifierConformitéFacture,
  type DonnéesFacture,
} from "@/lib/ohada/efacture-uemoa";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as DonnéesFacture;
    if (!body || !body.numéroFacture) {
      return NextResponse.json(
        { error: "Paramètres de la facture invalides" },
        { status: 400 }
      );
    }

    const résultat = vérifierConformitéFacture(body);
    return NextResponse.json(résultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
