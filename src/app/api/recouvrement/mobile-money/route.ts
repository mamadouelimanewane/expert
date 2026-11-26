import { NextResponse } from "next/server";
import {
  genererScenariosRelances,
  calculerSyntheseRecouvrement,
  type FactureClientCreance,
} from "@/lib/ohada/relance-paiement-mobile-money";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const creances: FactureClientCreance[] = Array.isArray(body.creances) ? body.creances : [];
    const dateDuJour = body.dateDuJour || new Date().toISOString().slice(0, 10);

    if (creances.length === 0) {
      return NextResponse.json({ error: "Aucune créance client fournie" }, { status: 400 });
    }

    const scenarios = genererScenariosRelances(creances, dateDuJour);
    const synthese = calculerSyntheseRecouvrement(creances, dateDuJour);

    return NextResponse.json({
      success: true,
      dateDuJour,
      synthese,
      scenarios,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors de la génération des relances Mobile Money" },
      { status: 500 }
    );
  }
}
