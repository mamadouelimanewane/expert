import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  auditerRemunerationsDirigeants,
  type ContexteSocieteAudit,
} from "@/lib/ohada/audit-remunerations-dirigeants";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { contexte?: ContexteSocieteAudit };
    if (!body || !body.contexte || !Array.isArray(body.contexte.dirigeants)) {
      return NextResponse.json(
        { error: "Paramètres de contexte d'audit des rémunérations invalides" },
        { status: 400 }
      );
    }

    const rapport = auditerRemunerationsDirigeants(body.contexte);
    return NextResponse.json(rapport);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
