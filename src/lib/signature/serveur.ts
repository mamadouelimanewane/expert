import { prismaSystem } from "@/lib/prisma";
import { lirePiece } from "@/lib/stockage-pieces";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { empreinte } from "./regles";

/** Adresse publique de l'application, pour les liens envoyés par e-mail. */
export function urlPublique(chemin: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://expert-pi.vercel.app").replace(/\/+$/, "");
  return `${base}${chemin}`;
}

export function ipDe(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "inconnue";
}

/** Contenu signé : le fichier du document, ou le texte. */
export async function contenuSigne(d: { documentId: string | null; texte: string | null; cabinetId: string | null }): Promise<{ contenu: Buffer; mimeType: string; nom: string } | null> {
  if (d.documentId) {
    const doc = await prismaSystem.document.findFirst({ where: { id: d.documentId, cabinetId: d.cabinetId }, select: { storageKey: true, originalName: true, mimeType: true } });
    if (!doc?.storageKey) return null;
    const p = await lirePiece(doc.storageKey);
    return p ? { contenu: p.contenu, mimeType: doc.mimeType || p.mimeType, nom: doc.originalName || p.nom } : null;
  }
  if (d.texte) return { contenu: Buffer.from(d.texte, "utf8"), mimeType: "text/plain; charset=utf-8", nom: "texte.txt" };
  return null;
}

export async function empreinteActuelle(d: { documentId: string | null; texte: string | null; cabinetId: string | null }): Promise<string | null> {
  const c = await contenuSigne(d);
  return c ? empreinte(c.contenu) : null;
}

export function emailConfigure() {
  return isEmailSendConfigured();
}

export async function envoyerInvitation(p: { email: string; nom: string; titre: string; cabinet: string; token: string; expireAt: Date }) {
  const lien = urlPublique(`/externe/signer/${p.token}`);
  const date = p.expireAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  await sendEmail({
    to: p.email,
    subject: `${p.cabinet} vous invite à signer : ${p.titre}`,
    text: `Bonjour ${p.nom},\n\n${p.cabinet} vous invite à signer électroniquement le document « ${p.titre} ».\n\nOuvrez ce lien personnel : ${lien}\n\nUn code de vérification vous sera envoyé à cette adresse au moment de signer. Le lien est valable jusqu'au ${date}.\n\nSi vous n'attendiez pas ce message, ignorez-le.`,
  });
  return lien;
}

export async function envoyerCode(p: { email: string; nom: string; titre: string; code: string }) {
  await sendEmail({
    to: p.email,
    subject: `Votre code de signature : ${p.code}`,
    text: `Bonjour ${p.nom},\n\nVotre code pour signer « ${p.titre} » est : ${p.code}\n\nIl est valable 10 minutes. Ne le communiquez à personne : le cabinet ne vous le demandera jamais.`,
  });
}
