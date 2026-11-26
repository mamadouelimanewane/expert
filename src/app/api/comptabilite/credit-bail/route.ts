import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  retraiterCreditBailSYSCOHADA,
  type ContratCreditBailInput,
} from "@/lib/ohada/credit-bail-syscohada";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { contrat?: ContratCreditBailInput };
    if (!body || !body.contrat || !body.contrat.valeurBienNeufXOF || !body.contrat.redevanceHTXOF) {
      return NextResponse.json(
        { error: "Paramètres de contrat de crédit-bail invalides" },
        { status: 400 }
      );
    }

    const bilan = retraiterCreditBailSYSCOHADA(body.contrat);
    return NextResponse.json(bilan);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
