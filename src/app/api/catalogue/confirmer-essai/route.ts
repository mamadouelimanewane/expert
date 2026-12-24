import { NextResponse } from "next/server";
import { confirmerEssai } from "@/lib/trial-requests";
import { rateLimit } from "@/lib/rate-limit";

// Lien reçu par e-mail : confirme l'adresse du prospect, puis ouvre son espace d'essai.
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await rateLimit("trial-confirm:" + ip, 20, 3600);
  const u = new URL(req.url);
  if (!limit.success) return NextResponse.redirect(new URL("/abonnement?confirmation=limite", u.origin));
  const ok = await confirmerEssai(u.searchParams.get("jeton") ?? "");
  return NextResponse.redirect(new URL(ok ? "/tableau-de-bord-essai?confirme=1" : "/abonnement?confirmation=invalide#demande", u.origin));
}
