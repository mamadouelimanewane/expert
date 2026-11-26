import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  auditerEtReconstituerCapitauxPropres,
  type StructureHautBilanInput,
} from "@/lib/ohada/reconstitution-capitaux-propres";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { structure?: StructureHautBilanInput };
    if (!body || !body.structure || !body.structure.capitalSocialXOF) {
      return NextResponse.json(
        { error: "Paramètres de structure de haut de bilan invalides" },
        { status: 400 }
      );
    }

    const bilan = auditerEtReconstituerCapitauxPropres(body.structure);
    return NextResponse.json(bilan);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
