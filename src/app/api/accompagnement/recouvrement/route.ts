import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  analyserPortefeuilleFactures,
  type FactureImpayée,
} from "@/lib/ohada/cockpit-recouvrement";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { factures?: FactureImpayée[] };
    if (!body || !Array.isArray(body.factures)) {
      return NextResponse.json(
        { error: "Liste des factures impayées manquante" },
        { status: 400 }
      );
    }

    const resultat = analyserPortefeuilleFactures(body.factures);
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
