import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  evaluerIndemnitesFinCarriere,
  type SalarieIFCInput,
  type HypothesesActuariellesInput,
} from "@/lib/ohada/indemnites-fin-carriere";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      salaries?: SalarieIFCInput[];
      hypotheses?: HypothesesActuariellesInput;
      provisionExercicePrecedentXOF?: number;
    };

    if (
      !body ||
      !Array.isArray(body.salaries) ||
      !body.hypotheses ||
      !body.hypotheses.ageRetraiteLegal
    ) {
      return NextResponse.json(
        { error: "Paramètres d'évaluation actuarielle des indemnités de retraite invalides" },
        { status: 400 }
      );
    }

    const bilan = evaluerIndemnitesFinCarriere(
      body.salaries,
      body.hypotheses,
      body.provisionExercicePrecedentXOF ?? 0
    );

    return NextResponse.json(bilan);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
