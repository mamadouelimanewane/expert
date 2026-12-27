// E-mails d'abonnement : paiement confirmé ou refusé, échéance proche, retour à l'offre Gratuit.
// Sans serveur d'envoi configuré, rien n'est envoyé et rien n'échoue : l'information reste visible sur la page Abonnement.
import { veutEmail } from "@/lib/cabinet/espace";
import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";

export type Evenement =
  | { type: "PAYE"; offre: string; montant: number; fin: Date; numeroRecu: string; paiementId: string }
  | { type: "ECHEC"; offre: string; montant: number; raison: string }
  | { type: "ECHEANCE"; offre: string; fin: Date; jours: number }
  | { type: "RETROGRADE"; offre: string }
  | { type: "ESSAI_PROCHE"; fin: Date; jours: number }
  | { type: "ESSAI_TERMINE" };

const LIB: Record<string, string> = { PRO: "Pro", GOLD: "Gold", PREMIUM: "Gold", STARTER: "Gratuit" };
const date = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;

export function messageAbonnement(e: Evenement, cabinet: string, site: string): { sujet: string; texte: string } {
  const page = `${site}/abonnement`;
  switch (e.type) {
    case "PAYE": return { sujet: `Paiement reçu — abonnement ${LIB[e.offre] ?? e.offre} actif`, texte: `Bonjour,\n\nNous avons bien reçu le paiement de ${xof(e.montant)} pour l'abonnement ${LIB[e.offre] ?? e.offre} de ${cabinet}.\nVotre abonnement est actif jusqu'au ${date(e.fin)}.\n\nReçu n° ${e.numeroRecu} : ${site}/abonnement/recu/${e.paiementId}\n\nMerci de votre confiance.\nL'équipe Cabinet 360` };
    case "ECHEC": return { sujet: "Votre paiement n'a pas abouti", texte: `Bonjour,\n\nLe paiement de ${xof(e.montant)} pour l'abonnement ${LIB[e.offre] ?? e.offre} de ${cabinet} n'a pas abouti (${e.raison}).\nAucun montant n'est dû à ce titre. Vous pouvez réessayer depuis ${page}.\n\nL'équipe Cabinet 360` };
    case "ECHEANCE": return { sujet: `Votre abonnement ${LIB[e.offre] ?? e.offre} arrive à échéance ${e.jours <= 0 ? "aujourd'hui" : `dans ${e.jours} jour(s)`}`, texte: `Bonjour,\n\nL'abonnement ${LIB[e.offre] ?? e.offre} de ${cabinet} est payé jusqu'au ${date(e.fin)}.\nPour le renouveler, rendez-vous sur ${page} : la nouvelle période s'ajoutera à celle en cours.\nSans renouvellement, le cabinet garde ses droits 7 jours après l'échéance, puis revient à l'offre Gratuit, sans perte de données.\n\nL'équipe Cabinet 360` };
    case "ESSAI_PROCHE": return { sujet: `Votre essai de Cabinet 360 se termine ${e.jours <= 0 ? "aujourd'hui" : `dans ${e.jours} jour(s)`}`, texte: `Bonjour,\n\nL'essai de ${cabinet} se termine le ${date(e.fin)}.\nPour garder toutes les fonctions (modules Pro, utilisateurs, dossiers sans limite), choisissez une offre sur ${page}.\nSans abonnement, le cabinet continue en offre Gratuit, sans perte de données.\n\nL'équipe Cabinet 360` };
    case "ESSAI_TERMINE": return { sujet: "Votre essai est terminé : le cabinet passe en offre Gratuit", texte: `Bonjour,\n\nL'essai de ${cabinet} est terminé. Le cabinet continue en offre Gratuit et toutes vos données sont conservées.\nVous pouvez passer à Pro ou Gold à tout moment depuis ${page}.\n\nL'équipe Cabinet 360` };
    case "RETROGRADE": return { sujet: "Votre cabinet est revenu à l'offre Gratuit", texte: `Bonjour,\n\nL'abonnement ${LIB[e.offre] ?? e.offre} de ${cabinet} n'a pas été renouvelé : le cabinet est revenu à l'offre Gratuit. Toutes vos données sont conservées.\nVous pouvez reprendre un abonnement à tout moment depuis ${page}.\n\nL'équipe Cabinet 360` };
  }
}

/** Envoie le message aux administrateurs du cabinet (et à l'adresse du cabinet). Ne lève jamais d'erreur. */
export async function notifierAbonnement(cabinetId: string, e: Evenement) {
  if (!isEmailSendConfigured()) return { envoye: 0 };
  try {
    const [c, admins] = await Promise.all([
      prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true, email: true, slug: true } }),
      prismaSystem.user.findMany({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { email: true, preferencesEmails: true } }).then((l) => l.filter((a) => veutEmail(a.preferencesEmails, "abonnement"))),
    ]);
    if (!c || c.slug.startsWith("demo-")) return { envoye: 0 };
    const site = (process.env.NEXT_PUBLIC_APP_URL || "https://expert-pi.vercel.app").replace(/\/+$/, "");
    const m = messageAbonnement(e, c.raisonSociale || c.nom, site);
    const destinataires = [...new Set([...admins.map((a) => a.email), c.email].filter((x): x is string => !!x && /@/.test(x)).map((x) => x.toLowerCase()))];
    let envoye = 0;
    for (const to of destinataires) { try { await sendEmail({ to, subject: m.sujet, text: m.texte }); envoye++; } catch { /* l'information reste sur la page Abonnement */ } }
    return { envoye };
  } catch { return { envoye: 0 }; }
}
