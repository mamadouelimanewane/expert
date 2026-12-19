import { NextResponse } from "next/server";
import { enregistrerErreur } from "@/lib/surveillance/erreurs";
import { rateLimit } from "@/lib/rate-limit";

// Remontée des erreurs survenues dans le navigateur (sans session, limitée par adresse IP).
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "inconnue";
  const rl = await rateLimit(`erreurs:${ip}`, 30, 3600);
  if (!rl.success) return NextResponse.json({ ok: false }, { status: 429 });
  const corps = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corps?.message) return NextResponse.json({ ok: false }, { status: 400 });
  try { await enregistrerErreur({ message: corps.message, chemin: corps.chemin, pile: corps.pile, navigateur: req.headers.get("user-agent") }); } catch (e) { console.error("Remontée d'erreur :", e); }
  return NextResponse.json({ ok: true });
}
