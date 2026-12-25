import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { AuditService } from "@/lib/audit";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { isWhatsAppConfigured, sendWhatsAppMessage } from "@/lib/whatsapp";
import { preparerRelance, tableauRecouvrement, tracerRelance } from "@/lib/relances/recouvrement-serveur";

// Recouvrement des honoraires : balance âgée, relances graduées, promesses de paiement.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const apercu = new URL(req.url).searchParams.get("apercu");
  if (apercu) {
    const r = await preparerRelance(session.cabinetId, apercu, null);
    return r ? NextResponse.json({ niveau: r.niveau, sujet: r.sujet, texte: r.texte, lienWhatsApp: r.lienWhatsApp }) : NextResponse.json({ error: "Rien d'échu pour ce client." }, { status: 404 });
  }
  const [t, reglage] = await Promise.all([tableauRecouvrement(session.cabinetId), prismaSystem.reglageRappels.findUnique({ where: { cabinetId: session.cabinetId } })]);
  return NextResponse.json({ ...t, relanceAuto: reglage?.relanceHonorairesAuto ?? false, email: isEmailSendConfigured(), whatsappApi: isWhatsAppConfigured() });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("relancer"), clientId: zId, canal: z.enum(["EMAIL", "WHATSAPP", "LIEN", "MANUEL"]) }),
  z.object({ action: z.literal("promesse"), invoiceId: zId, promesseLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), note: z.string().max(500).optional() }),
  z.object({ action: z.literal("payee"), invoiceId: zId, paidDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("reglage"), relanceAuto: z.boolean() }),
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
    if (b.relanceAuto && !isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (variables SMTP_* dans Vercel)." }, { status: 422 });
    await prismaSystem.reglageRappels.upsert({ where: { cabinetId }, create: { cabinetId, relanceHonorairesAuto: b.relanceAuto }, update: { relanceHonorairesAuto: b.relanceAuto } });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "promesse" || b.action === "payee") {
    const f = await prismaSystem.invoice.findFirst({ where: { id: b.invoiceId, cabinetId }, select: { id: true, clientId: true, status: true } });
    if (!f) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
    if (b.action === "payee") {
      if (!["SENT", "OVERDUE"].includes(f.status)) return NextResponse.json({ error: "Facture non ouverte." }, { status: 409 });
      await prismaSystem.invoice.update({ where: { id: f.id }, data: { status: "PAID", paidDate: new Date(`${b.paidDate}T12:00:00Z`) } });
      await AuditService.log({ action: "UPDATE", entity: "INVOICE", entityId: f.id, details: `Paiement constaté le ${b.paidDate} (recouvrement)` }).catch(() => undefined);
      return NextResponse.json({ ok: true });
    }
    const promesseLe = b.promesseLe ? new Date(`${b.promesseLe}T12:00:00Z`) : null;
    await prismaSystem.suiviRecouvrement.upsert({ where: { invoiceId: f.id }, create: { cabinetId, clientId: f.clientId, invoiceId: f.id, promesseLe, note: b.note ?? null }, update: { promesseLe, ...(b.note !== undefined ? { note: b.note } : {}) } });
    return NextResponse.json({ ok: true });
  }
  const r = await preparerRelance(cabinetId, b.clientId, null);
  if (!r) return NextResponse.json({ error: "Rien d'échu pour ce client." }, { status: 404 });
  if (r.niveau === 4 && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "La mise en demeure est envoyée par l'expert ou l'administrateur." }, { status: 403 });
  try {
    if (b.canal === "EMAIL") {
      if (!r.client.email) return NextResponse.json({ error: "Adresse e-mail du client absente." }, { status: 422 });
      if (!isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré." }, { status: 503 });
      await sendEmail({ to: r.client.email, subject: r.sujet, text: r.texte });
    } else if (b.canal === "WHATSAPP") {
      if (!r.client.telephone) return NextResponse.json({ error: "Numéro du client absent ou invalide." }, { status: 422 });
      if (!isWhatsAppConfigured()) return NextResponse.json({ error: "WhatsApp Business n'est pas configuré : utilisez le lien WhatsApp.", lienWhatsApp: r.lienWhatsApp }, { status: 503 });
      await sendWhatsAppMessage(r.client.telephone, r.texte);
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Envoi impossible.", lienWhatsApp: r.lienWhatsApp }, { status: 502 });
  }
  await tracerRelance(cabinetId, b.clientId, r.factures.map((f) => f.id), r.niveau);
  await AuditService.log({ action: "REMINDER_SENT", entity: "INVOICE", entityId: r.factures[0].id, details: `Relance niveau ${r.niveau} (${b.canal}) à ${r.client.nom} pour ${r.factures.map((f) => f.invoiceNumber).join(", ")}` }).catch(() => undefined);
  return NextResponse.json({ ok: true, niveau: r.niveau });
}
