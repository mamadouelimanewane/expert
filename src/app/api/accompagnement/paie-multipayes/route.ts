import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import {
  calculerBulletinPaie,
  type InputBulletinPaie,
} from "@/lib/ohada/paie-multipayes";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as InputBulletinPaie;
    if (!body || !body.pays || typeof body.salaireBrutXOF !== "number") {
      return NextResponse.json(
        { error: "Paramètres du bulletin de paie invalides" },
        { status: 400 }
      );
    }

    const bulletin = calculerBulletinPaie(body);
    return NextResponse.json(bulletin);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
