import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  comparerModesFinancement,
  type InputComparateurFinancement,
} from "@/lib/ohada/comparateur-financement";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as InputComparateurFinancement;
    if (!body || typeof body.montantBesoinXOF !== "number") {
      return NextResponse.json(
        { error: "Paramètres du comparateur de financement invalides" },
        { status: 400 }
      );
    }

    const resultat = comparerModesFinancement(body);
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
