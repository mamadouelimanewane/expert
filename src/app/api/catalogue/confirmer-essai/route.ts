import { NextResponse } from "next/server";
import { after } from "next/server";
import { confirmerEssaiDetail, TRIAL_REQUEST_COOKIE } from "@/lib/trial-requests";
import { ouvrirEspaceProspect } from "@/lib/saas/cabinet-essai";
import { rattacherParrain } from "@/lib/commercial/pilotage-serveur";
import { prismaSystem } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { TRIAL_DAYS } from "@/lib/trial-duration";

// Lien reçu par e-mail : confirme l'adresse du prospect, puis ouvre son espace d'essai sur l'appareil qui a ouvert le lien.
// Le remplissage du cabinet de démonstration se fait après la réponse et peut prendre une à deux minutes.
export const maxDuration = 300;

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // Le jeton est à usage unique et long : un compteur local suffit si le limiteur partagé est indisponible.
  const limit = await rateLimit("trial-confirm:" + ip, 20, 3600, { repliMemoire: true });
  const u = new URL(req.url);
  if (!limit.success) return NextResponse.redirect(new URL("/abonnement?confirmation=limite#demande", u.origin));
  const conf = await confirmerEssaiDetail(u.searchParams.get("jeton") ?? "");
  if (!conf) return NextResponse.redirect(new URL("/abonnement?confirmation=invalide#demande", u.origin));
  const acces = conf.acces;
  // Son propre espace de démonstration, prêt en une à deux minutes : l'invitation part par e-mail.
  after(async () => {
    try {
      const r = await ouvrirEspaceProspect(conf.id);
      if (r) {
        const d = await prismaSystem.demandeEssai.findUnique({ where: { id: conf.id }, select: { codeParrainage: true } });
        await rattacherParrain(r.cabinet.id, d?.codeParrainage ?? null).catch(() => undefined);
      }
    } catch (e) { console.error("[essai] ouverture automatique de l'espace", e); }
  });
  const r = NextResponse.redirect(new URL("/tableau-de-bord-essai?confirme=1&espace=1", u.origin));
  r.cookies.set(TRIAL_REQUEST_COOKIE, acces, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TRIAL_DAYS * 86400 });
  return r;
}
