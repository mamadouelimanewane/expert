import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

// Lien piège anti-aspiration. Il n'est jamais affiché à un humain et il est
// interdit aux robots dans robots.txt : seul un aspirateur qui suit tous les
// liens d'une page y arrive. On journalise l'événement (adresse masquée) pour
// le back-office, une fois par adresse et par heure, et on ne renvoie rien.

const masquer = (ip: string) => ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 2).join(".") + ".x.x";

async function piege(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "inconnue";
  const premiereFois = await rateLimit(`rl:piege:${ip}`, 1, 3600, { repliMemoire: true }).catch(() => ({ success: false }));
  if (premiereFois.success) {
    const ua = (req.headers.get("user-agent") ?? "sans navigateur").slice(0, 120);
    await prismaSystem.evenementSecurite.create({ data: { type: "ASPIRATION_PIEGE", adresse: `${masquer(ip)} — ${ua}`, ip } }).catch(() => undefined);
    console.warn(`[anti-aspiration] lien piège suivi depuis ${masquer(ip)} (${ua})`);
  }
  return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" } });
}

export const GET = piege;
export const POST = piege;
