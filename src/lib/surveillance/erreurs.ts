import { createHash } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { sendEmail, isEmailSendConfigured } from "@/lib/email-send";

// Suivi des erreurs de l'application, sans outil externe : chaque erreur est
// enregistrée sans donnée de cabinet ; une erreur jamais vue depuis 24 h
// prévient aussitôt les opérateurs de la plateforme (PLATEFORME_ADMINS).

const COUPE = (t: unknown, n: number) => String(t ?? "").replace(/[\u0000-\u001f]+/g, " ").slice(0, n);
// Retire ce qui ressemble à une adresse e-mail ou à un jeton, par prudence.
export const expurger = (t: string) => t.replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, "[adresse]").replace(/[A-Za-z0-9_-]{32,}/g, "[jeton]");
export const empreinteErreur = (message: string, chemin: string) => createHash("sha256").update(`${message.slice(0, 200)}|${chemin.replace(/\/[0-9a-f]{24}|\/\d+/gi, "/:id")}`).digest("hex").slice(0, 16);

export function operateurs(): string[] {
  return (process.env.PLATEFORME_ADMINS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
}

export async function enregistrerErreur(e: { message: unknown; chemin?: unknown; pile?: unknown; navigateur?: unknown }) {
  const message = expurger(COUPE(e.message, 500)) || "Erreur sans message";
  const chemin = COUPE(e.chemin, 300).split("?")[0];
  const empreinte = empreinteErreur(message, chemin);
  const dejaVue = await prismaSystem.erreurApplication.findFirst({ where: { empreinte, createdAt: { gte: new Date(Date.now() - 86_400_000) } }, select: { id: true } });
  await prismaSystem.erreurApplication.create({ data: { message, chemin, empreinte, pile: expurger(COUPE(e.pile, 4000)) || null, navigateur: COUPE(e.navigateur, 200) || null } });
  if (!dejaVue && operateurs().length && isEmailSendConfigured()) {
    await sendEmail({ to: operateurs().join(","), subject: `Cabinet 360 — nouvelle erreur : ${message.slice(0, 80)}`, text: `Écran : ${chemin || "inconnu"}\nMessage : ${message}\n\nDétail : /admin/erreurs` }).catch(() => {});
  }
}

/** Récapitulatif des dernières 24 h, envoyé par la tâche quotidienne. */
export async function recapitulatifErreurs(maintenant = new Date()) {
  const depuis = new Date(maintenant.getTime() - 86_400_000);
  const erreurs = await prismaSystem.erreurApplication.findMany({ where: { createdAt: { gte: depuis } }, select: { empreinte: true, message: true, chemin: true } });
  const groupes = new Map<string, { message: string; chemin: string | null; n: number }>();
  for (const e of erreurs) { const g = groupes.get(e.empreinte); if (g) g.n++; else groupes.set(e.empreinte, { message: e.message, chemin: e.chemin, n: 1 }); }
  if (groupes.size && operateurs().length && isEmailSendConfigured()) {
    const lignes = [...groupes.values()].sort((a, b) => b.n - a.n).slice(0, 20).map((g) => `- ${g.n} × ${g.message} (${g.chemin || "?"})`).join("\n");
    await sendEmail({ to: operateurs().join(","), subject: `Cabinet 360 — ${erreurs.length} erreur(s) en 24 h`, text: `${groupes.size} erreur(s) distincte(s) :\n${lignes}\n\nDétail : /admin/erreurs` });
  }
  // Conservation : 90 jours.
  await prismaSystem.erreurApplication.deleteMany({ where: { createdAt: { lt: new Date(maintenant.getTime() - 90 * 86_400_000) } } });
  return { total: erreurs.length, distinctes: groupes.size };
}
