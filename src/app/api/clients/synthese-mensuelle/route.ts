import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { isEmailSendConfigured } from "@/lib/email-send";
import { envoyerSynthese, moisEcoule, synthesesDuCabinet } from "@/lib/compta/synthese-serveur";

// Tableau de bord mensuel envoyé aux clients (dossiers tenus dans le journal comptable).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const mois = new URL(req.url).searchParams.get("mois") || moisEcoule();
  if (!/^\d{4}-\d{2}$/.test(mois)) return NextResponse.json({ error: "Mois au format AAAA-MM." }, { status: 400 });
  const [dossiers, reglage] = await Promise.all([synthesesDuCabinet(session.cabinetId, mois), prismaSystem.reglageRappels.findUnique({ where: { cabinetId: session.cabinetId } })]);
  return NextResponse.json({ mois, dossiers, actif: reglage?.syntheseMensuelle ?? false, email: isEmailSendConfigured() });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("envoyer"), clientId: zId, mois: z.string().regex(/^\d{4}-\d{2}$/) }),
  z.object({ action: z.literal("reglage"), actif: z.boolean() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (!isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (variables SMTP_* dans Vercel)." }, { status: 422 });
  if (p.data.action === "reglage") {
    if (!["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Réglage réservé à l'administrateur ou à l'expert." }, { status: 403 });
    await prismaSystem.reglageRappels.upsert({ where: { cabinetId }, create: { cabinetId, syntheseMensuelle: p.data.actif }, update: { syntheseMensuelle: p.data.actif } });
    return NextResponse.json({ ok: true });
  }
  const [d] = await synthesesDuCabinet(cabinetId, p.data.mois, p.data.clientId);
  if (!d) return NextResponse.json({ error: "Aucune écriture validée pour ce dossier." }, { status: 404 });
  try { await envoyerSynthese(cabinetId, d, p.data.mois, false, session.id); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Envoi impossible." }, { status: 502 }); }
  return NextResponse.json({ ok: true });
}
