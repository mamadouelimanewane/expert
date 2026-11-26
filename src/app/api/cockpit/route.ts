import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  calculerSyntheseCockpit,
  type DonneesCockpitClientInput,
} from "@/lib/ohada/cockpit-client-360";

const DONNEES_DEFAUT: DonneesCockpitClientInput = {
  raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE",
  formeJuridique: "SA avec Conseil",
  pays: "Côte d'Ivoire",
  drapeau: "🇨🇮",
  devise: "XOF",
  regimeFiscal: "Régime Réel Normal",
  soldeBanqueXOF: 35_000_000,
  soldeCaisseXOF: 5_000_000,
  soldeMobileMoneyXOF: 8_000_000,
  chiffreAffairesMoisXOF: 45_000_000,
  chiffreAffairesMoisPrecedentXOF: 40_000_000,
  creancesClientsTotalXOF: 50_000_000,
  creancesClientsEnRetardXOF: 12_000_000,
  dettesFournisseursTotalXOF: 30_000_000,
  dettesFournisseursEchuesXOF: 5_000_000,
  nombreEcrituresEnAttente471: 4,
  rapprochementBancaireAJour: false,
  dateClotureExercice: "2024-12-31",
  dateDuJour: new Date().toISOString().split("T")[0],
};

export async function GET() {
  const denied = await requireStaff();
  if (denied) return denied;

  const synthese = calculerSyntheseCockpit(DONNEES_DEFAUT);
  return NextResponse.json(synthese);
}

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { client?: DonneesCockpitClientInput };
    const donnees = body?.client || DONNEES_DEFAUT;
    const synthese = calculerSyntheseCockpit(donnees);
    return NextResponse.json(synthese);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
