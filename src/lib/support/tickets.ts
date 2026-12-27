import { prismaSystem } from "@/lib/prisma";
import { veutEmail } from "@/lib/cabinet/espace";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";

// Support de la plateforme : règles et notifications des tickets.

export const CATEGORIES = { QUESTION: "Question d'utilisation", ANOMALIE: "Anomalie / erreur", FACTURATION: "Abonnement et facturation", DEMANDE: "Demande d'évolution", DONNEES: "Données (import, export, suppression)" } as const;
export const PRIORITES = { NORMALE: "Normale", HAUTE: "Haute", URGENTE: "Urgente (travail bloqué)" } as const;
export const STATUTS = { OUVERT: "Ouvert", EN_COURS: "En cours", ATTENTE_CLIENT: "En attente de votre réponse", RESOLU: "Résolu", FERME: "Fermé" } as const;
export type Categorie = keyof typeof CATEGORIES;
export type Priorite = keyof typeof PRIORITES;
export type StatutTicket = keyof typeof STATUTS;

/** Délai de première réponse visé, en heures ouvrées approximées en heures calendaires. */
export const DELAI_REPONSE_H: Record<Priorite, number> = { URGENTE: 4, HAUTE: 24, NORMALE: 48 };

/** Le ticket a-t-il dépassé le délai de première réponse visé ? */
export function enRetard(t: { priorite: string; createdAt: Date; premiereReponseLe: Date | null; statut: string }, maintenant = new Date()): boolean {
  if (t.premiereReponseLe || t.statut === "RESOLU" || t.statut === "FERME") return false;
  const h = DELAI_REPONSE_H[(t.priorite as Priorite)] ?? 48;
  return maintenant.getTime() - t.createdAt.getTime() > h * 3_600_000;
}

/** Statut après un message : la réponse du support met le ticket en attente du client, celle du client le rouvre. */
export function statutApresMessage(actuel: string, auteur: "CLIENT" | "SUPPORT", interne: boolean): string {
  if (interne) return actuel === "OUVERT" ? "EN_COURS" : actuel;
  if (auteur === "SUPPORT") return actuel === "FERME" ? "FERME" : "ATTENTE_CLIENT";
  return actuel === "ATTENTE_CLIENT" || actuel === "RESOLU" || actuel === "FERME" ? "OUVERT" : actuel;
}

export async function prochainNumero(): Promise<number> {
  const dernier = await prismaSystem.ticketSupport.findFirst({ orderBy: { numero: "desc" }, select: { numero: true } });
  return (dernier?.numero ?? 1000) + 1;
}

const base = () => process.env.NEXTAUTH_URL || "https://expert-pi.vercel.app";
const equipe = () => [...(process.env.PLATEFORME_SUPPORT ?? "").split(","), ...(process.env.PLATEFORME_ADMINS ?? "").split(",")].map((e) => e.trim()).filter(Boolean);

/** Prévient l'équipe d'un nouveau ticket ou d'une réponse du cabinet. */
export async function prevenirEquipe(numero: number, sujet: string, priorite: string, texte: string, nouveau: boolean) {
  if (!isEmailSendConfigured()) return;
  const dest = [...new Set(equipe())];
  await Promise.all(dest.map((to) => sendEmail({ to, subject: `[Support Cabinet 360] ${nouveau ? "Nouveau ticket" : "Réponse du cabinet"} n° ${numero}${priorite === "URGENTE" ? " — URGENT" : ""} : ${sujet}`, text: `${texte.slice(0, 1500)}\n\nÀ traiter : ${base()}/backoffice (onglet Support).` }).catch(() => undefined)));
}

/** Prévient l'auteur du ticket d'une réponse du support (notification et e-mail). */
export async function prevenirAuteur(t: { id: string; cabinetId: string; auteurId: string; numero: number; sujet: string }, texte: string) {
  await prismaSystem.notification.create({ data: { cabinetId: t.cabinetId, userId: t.auteurId, type: "INFO", title: `Réponse du support — ticket n° ${t.numero}`, message: texte.slice(0, 300), lien: `/aide/support?ticket=${t.id}` } }).catch(() => undefined);
  if (!isEmailSendConfigured()) return;
  const u = await prismaSystem.user.findUnique({ where: { id: t.auteurId }, select: { email: true, firstName: true, preferencesEmails: true } });
  if (u?.email && veutEmail(u.preferencesEmails, "assistance")) await sendEmail({ to: u.email, subject: `Cabinet 360 — réponse à votre demande n° ${t.numero} : ${t.sujet}`, text: `Bonjour ${u.firstName},\n\n${texte}\n\nPour répondre ou suivre votre demande : ${base()}/aide/support?ticket=${t.id}\n\nL'équipe Cabinet 360` }).catch(() => undefined);
}
