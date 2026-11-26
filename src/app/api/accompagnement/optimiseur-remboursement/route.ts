import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  optimiserPlanRemboursement,
  type InputOptimiseurRemboursement,
} from "@/lib/ohada/optimiseur-remboursement";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as InputOptimiseurRemboursement;
    if (!body || typeof body.capitalXOF !== "number") {
      return NextResponse.json(
        { error: "Paramètres de l'optimiseur de remboursement invalides" },
        { status: 400 }
      );
    }

    const resultat = optimiserPlanRemboursement(body);
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
