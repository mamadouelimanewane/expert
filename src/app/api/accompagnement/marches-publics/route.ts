import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  evaluerConformiteOffre,
  type DossierMarchePublic,
} from "@/lib/ohada/marches-publics";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as DossierMarchePublic;
    if (!body || typeof body.montantEstimatifXOF !== "number") {
      return NextResponse.json(
        { error: "Données du dossier de marché public invalides" },
        { status: 400 }
      );
    }

    const resultat = evaluerConformiteOffre(body);
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
