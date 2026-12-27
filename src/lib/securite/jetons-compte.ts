import { createHash, randomBytes } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { sendEmail, isEmailSendConfigured } from "@/lib/email-send";

// Liens à usage unique pour définir un mot de passe (oubli ou invitation).
export const DUREE_REINITIALISATION_MIN = 30;
export const DUREE_INVITATION_JOURS = 7;

export const empreinteJeton = (jeton: string) => createHash("sha256").update(`compte:${jeton}`).digest("hex");
const base = () => (process.env.NEXT_PUBLIC_APP_URL || "https://expert-pi.vercel.app").replace(/\/+$/, "");

/** Jeton non utilisé. Sur MongoDB, `utiliseAt: null` ne trouve pas un champ absent : un jeton tout juste
 *  créé n'a pas de champ utiliseAt, il faut donc aussi accepter « champ absent ». */
export const NON_UTILISE = { OR: [{ utiliseAt: null }, { utiliseAt: { isSet: false } }] };

export async function creerJeton(userId: string, type: "REINITIALISATION" | "INVITATION"): Promise<string> {
  const jeton = randomBytes(32).toString("base64url");
  // Un nouveau lien annule les précédents du même type.
  await prismaSystem.jetonCompte.updateMany({ where: { userId, type, ...NON_UTILISE }, data: { utiliseAt: new Date() } });
  const expireAt = new Date(Date.now() + (type === "INVITATION" ? DUREE_INVITATION_JOURS * 86_400_000 : DUREE_REINITIALISATION_MIN * 60_000));
  await prismaSystem.jetonCompte.create({ data: { userId, type, empreinte: empreinteJeton(jeton), expireAt, utiliseAt: null } });
  return jeton;
}

export async function jetonValide(jeton: string) {
  if (!jeton || jeton.length < 30) return null;
  const j = await prismaSystem.jetonCompte.findUnique({ where: { empreinte: empreinteJeton(jeton) } });
  if (!j || j.utiliseAt || j.expireAt < new Date()) return null;
  return j;
}

export function lienDefinition(jeton: string) { return `${base()}/definir-mot-de-passe/${jeton}`; }

export async function envoyerLien(email: string, prenom: string, jeton: string, type: "REINITIALISATION" | "INVITATION", cabinet?: string | null) {
  if (!isEmailSendConfigured()) throw new Error("L'envoi d'e-mails n'est pas configuré.");
  const lien = lienDefinition(jeton);
  const invit = type === "INVITATION";
  const sujet = invit ? `Invitation à rejoindre ${cabinet ?? "votre cabinet"} sur Cabinet 360` : "Cabinet 360 — choisir un nouveau mot de passe";
  const texte = invit
    ? `Bonjour ${prenom},\n\n${cabinet ?? "Votre cabinet"} vous invite à utiliser Cabinet 360.\nChoisissez votre mot de passe avec ce lien (valable ${DUREE_INVITATION_JOURS} jours, utilisable une fois) :\n${lien}\n\nSi vous n'attendiez pas cette invitation, ignorez ce message.`
    : `Bonjour ${prenom},\n\nUne demande de nouveau mot de passe a été faite pour votre compte Cabinet 360.\nChoisissez-le avec ce lien (valable ${DUREE_REINITIALISATION_MIN} minutes, utilisable une fois) :\n${lien}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe actuel reste valable.`;
  await sendEmail({ to: email, subject: sujet, text: texte });
}
