import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  genererPlaquetteAnnuelle,
  type ClientPlaquetteInput,
} from "@/lib/ohada/plaquette-annuelle-comptes";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { client?: ClientPlaquetteInput };
    if (!body || !body.client || !Array.isArray(body.client.historique3Ans) || !body.client.bilanActuel) {
      return NextResponse.json(
        { error: "Paramètres de données client pour la plaquette annuelle invalides" },
        { status: 400 }
      );
    }

    const plaquette = genererPlaquetteAnnuelle(body.client);
    return NextResponse.json(plaquette);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
