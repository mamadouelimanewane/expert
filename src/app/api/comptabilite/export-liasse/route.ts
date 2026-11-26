import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  générerLiasseSYSCOHADA,
  type DonnéesLiasse,
  type FormatExport,
} from "@/lib/ohada/export-liasse-syscohada";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      données?: DonnéesLiasse;
      format?: FormatExport;
    };
    if (!body || !body.données) {
      return NextResponse.json(
        { error: "Données de liasse SYSCOHADA manquantes" },
        { status: 400 }
      );
    }

    const resultat = générerLiasseSYSCOHADA(
      body.données,
      body.format ?? "EXCEL_DGI"
    );
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
