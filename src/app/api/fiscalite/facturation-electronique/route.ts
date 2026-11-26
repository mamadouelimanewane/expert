import { NextResponse } from "next/server";
import {
  certifierFactureDGI,
  type FactureSourcePourCertification,
} from "@/lib/ohada/facturation-electronique-certifiee";

export async function POST(request: Request) {
  try {
    const body: FactureSourcePourCertification = await request.json();

    if (!body || !body.numeroFacture || !body.emetteur) {
      return NextResponse.json({ error: "Données de facture incomplètes" }, { status: 400 });
    }

    const resultat = certifierFactureDGI(body);

    return NextResponse.json({
      success: true,
      resultat,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors de la certification fiscale" },
      { status: 500 }
    );
  }
}
