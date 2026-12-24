import { NextResponse } from "next/server";
import { requireOperateur } from "@/lib/securite/operateur";

export async function POST() {
  const { denied } = await requireOperateur();
  if (denied) return denied;

  return NextResponse.json(
    {
      error:
        "Le compte de démonstration partagé est désactivé jusqu'à la création d'un environnement isolé et en lecture seule.",
    },
    { status: 503 }
  );
}
