import { NextResponse } from "next/server";
import { z } from "zod";
import { registerTrial, TRIAL_REQUEST_COOKIE, DemandeEnDouble } from "@/lib/trial-requests";
import { TRIAL_DAYS } from "@/lib/trial-duration";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  cabinet: z.string().trim().min(2).max(160),
  offer: z.enum(["", "gratuit", "pro", "gold", "essai", "cabinet", "essentiel", "complet"]).default(""),
  message: z.string().trim().max(1500).default(""),
  source: z.string().trim().max(60).regex(/^[\w.\-]*$/).optional().catch(undefined),
  codeParrainage: z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{8}$/).optional().catch(undefined),
});

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await rateLimit("trial-request:" + ip, 5, 3600, { repliMemoire: true });
  if (!limit.success) return NextResponse.json({ error: limit.backend === "indisponible" ? "Service momentanément indisponible : réessayez dans quelques minutes." : "Trop de demandes depuis cette connexion : réessayez dans une heure." }, { status: limit.backend === "indisponible" ? 503 : 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Vérifiez les informations du formulaire." }, { status: 400 });
  try {
    const token = await registerTrial(parsed.data);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(TRIAL_REQUEST_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TRIAL_DAYS * 86400 });
    return response;
  } catch (error) {
    if (error instanceof DemandeEnDouble || (error as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Une demande existe déjà pour cette adresse. Utilisez le lien de votre navigateur initial ou contactez l’équipe." }, { status: 409 });
    }
    return NextResponse.json({ error: "Enregistrement indisponible. Veuillez réessayer ultérieurement." }, { status: 503 });
  }
}
