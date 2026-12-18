import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody } from "@/lib/validation";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { nouveauJeton } from "@/lib/signature/regles";
import { urlPublique } from "@/lib/signature/serveur";

// Espace salarié, côté cabinet : ouverture des accès (lien personnel), envoi
// de l'invitation, et traitement des demandes des salariés.

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId") ?? "";
  if (!objectId.safeParse(clientId).success) return NextResponse.json({ error: "Dossier requis." }, { status: 400 });
  const [salaries, demandes] = await Promise.all([
    prisma.employee.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true, position: true, email: true, phone: true, espaceToken: true, espaceActif: true, espaceOuvertAt: true } }),
    prisma.demandeSalarie.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { createdAt: "desc" }, take: 300 }),
  ]);
  return NextResponse.json({
    emailConfigure: isEmailSendConfigured(),
    salaries: salaries.map(({ espaceToken, ...s }) => ({ ...s, lien: espaceToken && s.espaceActif ? urlPublique(`/externe/salarie/${espaceToken}`) : null })),
    demandes,
  });
}

const action = z.object({ employeeId: objectId, action: z.enum(["activer", "desactiver", "renouveler", "inviter"]) });

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, action);
  if (invalid) return invalid;
  const e = await prisma.employee.findFirst({ where: { id: data.employeeId, cabinetId: session.cabinetId }, select: { id: true, firstName: true, email: true, espaceToken: true, espaceActif: true, client: { select: { companyName: true } } } });
  if (!e) return NextResponse.json({ error: "Salarié introuvable." }, { status: 404 });
  if (data.action === "desactiver") {
    await prisma.employee.update({ where: { id: e.id }, data: { espaceActif: false } });
    return NextResponse.json({ ok: true });
  }
  let token = e.espaceToken;
  if (data.action === "renouveler" || !token) token = nouveauJeton();
  await prisma.employee.update({ where: { id: e.id }, data: { espaceToken: token, espaceActif: true } });
  const lien = urlPublique(`/externe/salarie/${token}`);
  if (data.action === "inviter") {
    if (!e.email) return NextResponse.json({ error: "Ce salarié n'a pas d'adresse e-mail : transmettez le lien par WhatsApp ou SMS.", lien }, { status: 400 });
    if (!isEmailSendConfigured()) return NextResponse.json({ error: "Envoi d'e-mails non configuré : transmettez le lien vous-même.", lien }, { status: 503 });
    await sendEmail({ to: e.email, subject: "Votre espace salarié : bulletins de paie et demandes", text: `Bonjour ${e.firstName},\n\n${e.client.companyName ?? "Votre employeur"} vous ouvre un espace personnel : vos bulletins de paie, votre attestation de salaire et vos demandes (congé, attestation, correction).\n\nVotre lien personnel : ${lien}\n\nGardez-le pour vous : il donne accès à vos bulletins.` });
  }
  return NextResponse.json({ ok: true, lien });
}

const reponse = z.object({ id: objectId, statut: z.enum(["TRAITEE", "REFUSEE", "OUVERTE"]), reponse: z.string().trim().max(2000).optional() });

export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, reponse);
  if (invalid) return invalid;
  const r = await prisma.demandeSalarie.updateMany({
    where: { id: data.id, cabinetId: session.cabinetId },
    data: { statut: data.statut, reponse: data.reponse ?? null, traiteeAt: data.statut === "OUVERTE" ? null : new Date(), traiteeParId: session.id },
  });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
}
