import { NextResponse } from "next/server";
import { confirmerEssai, TRIAL_REQUEST_COOKIE } from "@/lib/trial-requests";
import { rateLimit } from "@/lib/rate-limit";
import { TRIAL_DAYS } from "@/lib/trial-duration";

// Lien reçu par e-mail : confirme l'adresse du prospect, puis ouvre son espace d'essai sur l'appareil qui a ouvert le lien.
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // Le jeton est à usage unique et long : un compteur local suffit si le limiteur partagé est indisponible.
  const limit = await rateLimit("trial-confirm:" + ip, 20, 3600, { repliMemoire: true });
  const u = new URL(req.url);
  if (!limit.success) return NextResponse.redirect(new URL("/abonnement?confirmation=limite#demande", u.origin));
  const acces = await confirmerEssai(u.searchParams.get("jeton") ?? "");
  if (!acces) return NextResponse.redirect(new URL("/abonnement?confirmation=invalide#demande", u.origin));
  const r = NextResponse.redirect(new URL("/tableau-de-bord-essai?confirme=1", u.origin));
  r.cookies.set(TRIAL_REQUEST_COOKIE, acces, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TRIAL_DAYS * 86400 });
  return r;
}
