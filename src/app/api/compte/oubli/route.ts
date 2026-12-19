import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { creerJeton, envoyerLien } from "@/lib/securite/jetons-compte";
import { rateLimit } from "@/lib/rate-limit";

// Mot de passe oublié : la réponse est toujours la même, que le compte existe
// ou non, pour ne pas révéler les adresses inscrites.
const REPONSE = { ok: true, message: "Si un compte correspond à cette adresse, un lien vient d'être envoyé. Il est valable 30 minutes." };

export async function POST(req: Request) {
  const corps = (await req.json().catch(() => ({}))) as { email?: string };
  const email = (corps.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "inconnue";
  const [parIp, parAdresse] = await Promise.all([rateLimit(`oubli:ip:${ip}`, 10, 3600), rateLimit(`oubli:mail:${email}`, 3, 3600)]);
  if (!parIp.success || !parAdresse.success) return NextResponse.json(REPONSE);
  try {
    const u = await prismaSystem.user.findUnique({ where: { email }, select: { id: true, firstName: true, isActive: true } });
    if (u?.isActive) await envoyerLien(email, u.firstName, await creerJeton(u.id, "REINITIALISATION"), "REINITIALISATION");
  } catch (e) { console.error("Mot de passe oublié :", e); }
  return NextResponse.json(REPONSE);
}
