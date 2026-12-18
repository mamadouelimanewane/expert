import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { trierEmails } from "@/lib/messagerie/boite-equipe";
import { adresseDe } from "@/lib/messagerie/tri-email";

// E-mails entrants transférés par un service de messagerie (Mailgun, Postmark,
// SendGrid, Cloudflare Email Workers… configurés pour poster du JSON) vers la
// boîte de l'équipe d'un cabinet.
//
// POST /api/webhooks/email-entrant?cabinet=<slug>
// En-tête : Authorization: Bearer <EMAIL_ENTRANT_TOKEN>
// Corps : { from, subject, text, html?, messageId?, date? }

function autorise(req: Request) {
  const attendu = process.env.EMAIL_ENTRANT_TOKEN;
  const recu = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!attendu || attendu.length < 24 || !recu) return false;
  const a = Buffer.from(attendu), b = Buffer.from(recu);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!autorise(req)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("cabinet") ?? "";
  const cabinet = /^[a-z0-9-]{2,60}$/.test(slug) ? await prismaSystem.cabinet.findUnique({ where: { slug }, select: { id: true } }) : null;
  if (!cabinet) return NextResponse.json({ error: "Cabinet inconnu." }, { status: 404 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  const from = String(b.from ?? b.From ?? b.sender ?? "").slice(0, 300);
  const sujet = String(b.subject ?? b.Subject ?? "(Sans objet)").slice(0, 300);
  const texte = String(b.text ?? b.TextBody ?? b["body-plain"] ?? "").slice(0, 20000) || String(b.html ?? b.HtmlBody ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 20000);
  const messageId = String(b.messageId ?? b.MessageID ?? b["Message-Id"] ?? "").slice(0, 300) || null;
  if (!from) return NextResponse.json({ error: "Expéditeur manquant." }, { status: 400 });
  if (messageId && await prismaSystem.communication.findFirst({ where: { cabinetId: cabinet.id, messageId }, select: { id: true } })) return NextResponse.json({ ok: true, doublon: true });
  const adresse = adresseDe(from);
  const date = typeof b.date === "string" && !Number.isNaN(Date.parse(b.date)) ? new Date(b.date) : new Date();
  await prismaSystem.communication.create({
    data: { cabinetId: cabinet.id, type: "email", sender: from.replace(/<[^>]+>/, "").trim() || adresse || from, subject: sujet, preview: texte.slice(0, 200), content: texte, date, read: false, tags: adresse ? [`de:${adresse}`] : [], messageId },
  });
  const tri = await trierEmails(cabinet.id);
  return NextResponse.json({ ok: true, ...tri });
}
