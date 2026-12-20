import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Renseignez votre demande d’essai sur la page abonnement." }, { status: 410 });
}
