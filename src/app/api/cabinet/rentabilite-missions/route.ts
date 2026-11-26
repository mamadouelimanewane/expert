import { NextResponse } from "next/server";
import {
  analyserRentabiliteMission,
  calculerSyntheseCabinetPractice,
  type MissionCabinetRentabiliteInput,
} from "@/lib/ohada/practice-management-rentabilite";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const missions: MissionCabinetRentabiliteInput[] = Array.isArray(body.missions) ? body.missions : [body];

    if (missions.length === 0) {
      return NextResponse.json({ error: "Aucune mission fournie" }, { status: 400 });
    }

    const analyses = missions.map(analyserRentabiliteMission);
    const synthese = calculerSyntheseCabinetPractice(analyses);

    return NextResponse.json({
      success: true,
      synthese,
      analyses,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors de l'analyse de rentabilité des missions" },
      { status: 500 }
    );
  }
}
