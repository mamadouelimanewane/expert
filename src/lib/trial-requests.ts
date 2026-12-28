import { randomBytes, createHash } from "crypto";
import { cookies } from "next/headers";
import { encode, decode } from "next-auth/jwt";
import { prismaSystem } from "@/lib/prisma";
import { TRIAL_DAYS } from "@/lib/trial-duration";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";

export const TRIAL_REQUEST_COOKIE = "cabinet360_trial_request";
const seconds = TRIAL_DAYS * 86400;
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

function secret() {
  const value = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!value) throw new Error("Secret de session indisponible");
  return value;
}
const base = () => process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://expert-pi.vercel.app";
const operateurs = () => (process.env.PLATEFORME_ADMINS ?? "").split(",").map((e) => e.trim()).filter(Boolean);

export class DemandeEnDouble extends Error {}

type Entree = { name: string; email: string; cabinet: string; message: string; offer?: string; source?: string; codeParrainage?: string };

/** Enregistre la demande (une par adresse), prévient les opérateurs et envoie le lien de confirmation. */
export async function registerTrial(input: Entree) {
  const key = secret();
  const id = sha(input.email);
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + seconds * 1000);
  const tokenId = randomBytes(32).toString("hex");
  const confirmation = randomBytes(24).toString("base64url");
  const token = await encode({ secret: key, token: { purpose: "registered-trial", id, tokenId }, maxAge: seconds });
  if (await prismaSystem.demandeEssai.findUnique({ where: { id }, select: { id: true } })) throw new DemandeEnDouble();
  await prismaSystem.demandeEssai.create({ data: { id, ...input, offer: input.offer || null, source: input.source || null, codeParrainage: input.codeParrainage || null, createdAt, expiresAt, tokenHash: sha(tokenId), statut: "NOUVELLE", jetonConfirmation: sha(confirmation) } });
  await notifier(input, confirmation).catch(() => {});
  return token;
}

async function notifier(d: Entree, confirmation: string) {
  if (!isEmailSendConfigured()) return;
  const lien = `${base()}/api/catalogue/confirmer-essai?jeton=${confirmation}`;
  await sendEmail({ to: d.email, subject: "Cabinet 360 : confirmez votre adresse pour ouvrir votre essai", text: `Bonjour ${d.name},\n\nMerci pour votre demande d'essai pour ${d.cabinet}. Confirmez votre adresse en ouvrant ce lien :\n${lien}\n\nL'équipe Cabinet 360` });
  const ops = operateurs();
  if (ops.length) await sendEmail({ to: ops.join(","), subject: `Nouvelle demande d'essai : ${d.cabinet}`, text: `${d.name} <${d.email}>\nCabinet : ${d.cabinet}\nOffre : ${d.offer || "non précisée"}\n\n${d.message || "(sans message)"}\n\nÀ traiter dans Administration › Prospects : ${base()}/admin/prospects` });
}

/** Confirme l'adresse à partir du lien reçu par e-mail et renvoie un jeton d'accès pour l'appareil qui l'a ouvert
 *  (le lien est souvent ouvert sur le téléphone, dans un autre navigateur que celui de la demande). */
export async function confirmerEssai(jeton: string): Promise<string | null> {
  return (await confirmerEssaiDetail(jeton))?.acces ?? null;
}

export async function confirmerEssaiDetail(jeton: string): Promise<{ acces: string; id: string } | null> {
  if (!jeton || jeton.length < 20) return null;
  const d = await prismaSystem.demandeEssai.findFirst({ where: { jetonConfirmation: sha(jeton) }, select: { id: true, expiresAt: true } });
  if (!d || d.expiresAt.getTime() <= Date.now()) return null;
  const tokenId = randomBytes(32).toString("hex");
  const restant = Math.max(60, Math.floor((d.expiresAt.getTime() - Date.now()) / 1000));
  const acces = await encode({ secret: secret(), token: { purpose: "registered-trial", id: d.id, tokenId }, maxAge: restant });
  await prismaSystem.demandeEssai.update({ where: { id: d.id }, data: { emailConfirmeLe: new Date(), jetonConfirmation: null, tokenHashConfirmation: sha(tokenId) } });
  return { acces, id: d.id };
}

/** La confirmation n'est exigée que si la messagerie est configurée (sinon le prospect ne pourrait jamais la recevoir). */
export const confirmationExigee = () => isEmailSendConfigured();

export async function getRegisteredTrial() {
  const value = (await cookies()).get(TRIAL_REQUEST_COOKIE)?.value;
  if (!value) return null;
  try {
    const token = await decode({ secret: secret(), token: value });
    if (token?.purpose !== "registered-trial" || typeof token.id !== "string" || !/^[a-f0-9]{64}$/.test(token.id) || typeof token.tokenId !== "string") return null;
    const record = await prismaSystem.demandeEssai.findUnique({ where: { id: token.id } });
    const empreinte = sha(token.tokenId);
    return record && record.expiresAt.getTime() > Date.now() && (record.tokenHash === empreinte || record.tokenHashConfirmation === empreinte) ? record : null;
  } catch { return null; }
}
