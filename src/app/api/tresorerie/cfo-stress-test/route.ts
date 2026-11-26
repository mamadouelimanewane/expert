import { NextResponse } from "next/server";
import {
  executerStressTestTresorerie,
  type FluxHebdomadairePrevu,
  type StressTestScenarioParametres,
} from "@/lib/ohada/cfo-stress-test-tresorerie";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const flux: FluxHebdomadairePrevu[] = Array.isArray(body.flux) ? body.flux : [];
    const parametres: StressTestScenarioParametres = body.parametres;

    if (flux.length === 0 || !parametres) {
      return NextResponse.json({ error: "Données de flux ou paramètres manquants" }, { status: 400 });
    }

    const rapport = executerStressTestTresorerie(flux, parametres);

    return NextResponse.json({
      success: true,
      rapport,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors du calcul du stress-test de trésorerie" },
      { status: 500 }
    );
  }
}
