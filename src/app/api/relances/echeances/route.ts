import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { isWhatsAppConfigured, sendWhatsAppMessage } from "@/lib/whatsapp";
import { construireRappels, tracerRappel } from "@/lib/relances/echeances-serveur";

// GET  : rappels dus (déclarations proches ou en retard, factures d'honoraires échues), message prêt par client.
// POST : { action: "envoyer", clientId, canal: "EMAIL"|"WHATSAPP" } ; { action: "lien", clientId } (trace l'ouverture de WhatsApp) ;
//        { action: "reglage", emailAuto, joursAvant } (administrateur ou expert).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const [dossiers, reglage] = await Promise.all([construireRappels(session.cabinetId), prismaSystem.reglageRappels.findUnique({ where: { cabinetId: session.cabinetId } })]);
  return NextResponse.json({ dossiers, reglage: { emailAuto: reglage?.emailAuto ?? false, joursAvant: reglage?.joursAvant ?? 5 }, email: isEmailSendConfigured(), whatsappApi: isWhatsAppConfigured() });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("envoyer"), clientId: zId, canal: z.enum(["EMAIL", "WHATSAPP"]) }),
  z.object({ action: z.literal("lien"), clientId: zId }),
  z.object({ action: z.literal("reglage"), emailAuto: z.boolean(), joursAvant: z.number().int().min(1).max(30) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "reglage") {
    if (!["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Réglage réservé à l'administrateur ou à l'expert." }, { status: 403 });
    if (b.emailAuto && !isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (variables SMTP_* dans Vercel)." }, { status: 422 });
    await prismaSystem.reglageRappels.upsert({ where: { cabinetId }, create: { cabinetId, emailAuto: b.emailAuto, joursAvant: b.joursAvant }, update: { emailAuto: b.emailAuto, joursAvant: b.joursAvant } });
    return NextResponse.json({ ok: true });
  }
  const dossier = (await construireRappels(cabinetId)).find((d) => d.clientId === b.clientId);
  if (!dossier) return NextResponse.json({ error: "Aucun rappel dû pour ce client." }, { status: 404 });
  if (b.action === "lien") {
    await tracerRappel({ cabinetId, clientId: b.clientId, canal: "WHATSAPP_LIEN", objets: dossier.objets, parId: session.id });
    return NextResponse.json({ ok: true });
  }
  try {
    if (b.canal === "EMAIL") {
      if (!dossier.email) return NextResponse.json({ error: "Adresse e-mail du client absente : complétez sa fiche." }, { status: 422 });
      if (!isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré : utilisez WhatsApp ou copiez le message." }, { status: 503 });
      await sendEmail({ to: dossier.email, subject: dossier.sujet, text: dossier.texte });
    } else {
      if (!dossier.telephone) return NextResponse.json({ error: "Numéro du client absent ou invalide : complétez sa fiche." }, { status: 422 });
      if (!isWhatsAppConfigured()) return NextResponse.json({ error: "WhatsApp Business n'est pas configuré : utilisez « Ouvrir dans WhatsApp ».", lienWhatsApp: dossier.lienWhatsApp }, { status: 503 });
      await sendWhatsAppMessage(dossier.telephone, dossier.texte);
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Envoi impossible.", lienWhatsApp: dossier.lienWhatsApp }, { status: 502 });
  }
  await tracerRappel({ cabinetId, clientId: b.clientId, canal: b.canal, objets: dossier.objets, parId: session.id });
  return NextResponse.json({ envoye: true });
}
