import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controlerMotDePasse } from "@/lib/securite/regles";
import { journaliser } from "@/lib/securite/connexion";
import { rateLimit } from "@/lib/rate-limit";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { veutEmail } from "@/lib/cabinet/espace";

// Changement de mot de passe par l'utilisateur connecté : l'ancien est exigé,
// toutes les sessions ouvertes sont ensuite fermées (reconnexion demandée).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const limite = await rateLimit("changement-mdp:" + session.id, 5, 3600, { repliMemoire: true });
  if (!limite.success) return NextResponse.json({ error: "Trop d'essais : réessayez dans une heure." }, { status: 429 });
  const corps = (await req.json().catch(() => null)) as { actuel?: unknown; nouveau?: unknown } | null;
  const actuel = typeof corps?.actuel === "string" ? corps.actuel : "", nouveau = typeof corps?.nouveau === "string" ? corps.nouveau : "";
  const u = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { id: true, email: true, firstName: true, lastName: true, password: true, cabinetId: true, preferencesEmails: true } });
  if (!u || !actuel || !(await bcrypt.compare(actuel, u.password))) return NextResponse.json({ error: "Mot de passe actuel incorrect." }, { status: 400 });
  const manques = controlerMotDePasse(nouveau, { email: u.email, nom: `${u.firstName} ${u.lastName}` });
  if (manques.length) return NextResponse.json({ error: `Le nouveau mot de passe doit comporter : ${manques.join(", ")}.` }, { status: 400 });
  if (await bcrypt.compare(nouveau, u.password)) return NextResponse.json({ error: "Choisissez un mot de passe différent de l'actuel." }, { status: 400 });
  const maintenant = new Date();
  await prismaSystem.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(nouveau, 12), motDePasseChangeLe: maintenant, sessionsRevoqueesLe: maintenant } });
  await journaliser("MOT_DE_PASSE_CHANGE", u.email, { cabinetId: u.cabinetId, userId: u.id });
  if (isEmailSendConfigured() && veutEmail(u.preferencesEmails, "securite")) {
    await sendEmail({ to: u.email, subject: "Cabinet 360 — votre mot de passe a été changé", text: `Bonjour ${u.firstName},

Le mot de passe de votre compte Cabinet 360 vient d'être changé (${maintenant.toLocaleString("fr-FR", { timeZone: "UTC" })} UTC). Si ce n'est pas vous, demandez immédiatement un nouveau mot de passe depuis la page de connexion et prévenez l'administrateur de votre cabinet.

L'équipe Cabinet 360` }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true, message: "Mot de passe changé. Toutes vos sessions sont fermées : reconnectez-vous avec le nouveau mot de passe." });
}
