import { NextResponse } from "next/server";
import {
  analyserPieceJustificative,
  calculerSyntheseBatch,
  type PieceJustificativeBrute,
} from "@/lib/ohada/smart-ingestion-pieces";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pieces: PieceJustificativeBrute[] = Array.isArray(body.pieces) ? body.pieces : [body];

    if (pieces.length === 0) {
      return NextResponse.json({ error: "Aucune pièce fournie" }, { status: 400 });
    }

    const analyses = pieces.map(analyserPieceJustificative);
    const synthese = calculerSyntheseBatch(analyses);

    return NextResponse.json({
      success: true,
      synthese,
      analyses,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors de l'ingestion de pièces" },
      { status: 500 }
    );
  }
}
