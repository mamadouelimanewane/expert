// Indicateurs du back-office de la plateforme : revenu mensuel récurrent, répartition par offre, essais qui expirent.
import { PRIX_GOLD, PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";
import { offreDePlan } from "@/lib/saas/abonnement";

type C = { plan: string; statut: string; maxCollaborateurs: number; trialExpiresAt: Date | null; abonnementFin: Date | null; periodicite: string | null; createdAt: Date; slug?: string };

/** Revenu mensuel récurrent : abonnements actifs payés (Pro et Gold), au prix mensuel par utilisateur abonné. Les démonstrations sont exclues. */
export function indicateursPlateforme(cabinets: C[], maintenant = new Date(), estDemo: (slug?: string) => boolean = () => false) {
  const reels = cabinets.filter((c) => !estDemo(c.slug));
  const parOffre = { GRATUIT: 0, PRO: 0, GOLD: 0 };
  let mrr = 0, essais = 0, essaisQuiExpirent = 0, enRetard = 0, nouveaux30j = 0;
  for (const c of reels) {
    const o = offreDePlan(c.plan);
    parOffre[o]++;
    if (c.statut === "TRIAL" && c.trialExpiresAt && c.trialExpiresAt.getTime() > maintenant.getTime()) { essais++; if (c.trialExpiresAt.getTime() - maintenant.getTime() <= 7 * 86_400_000) essaisQuiExpirent++; }
    if (c.statut === "PAST_DUE") enRetard++;
    if (maintenant.getTime() - c.createdAt.getTime() <= 30 * 86_400_000) nouveaux30j++;
    if (o !== "GRATUIT" && c.statut === "ACTIVE" && c.abonnementFin && c.abonnementFin.getTime() >= maintenant.getTime()) {
      // Abonnement annuel : montant réellement payé (12 mois au prix de 10) ramené au mois.
      const mensuel = o === "GOLD" ? PRIX_GOLD : PRIX_PRO;
      mrr += (c.periodicite === "ANNUEL" ? prixAnnuel(mensuel) / 12 : mensuel) * Math.max(1, c.maxCollaborateurs);
    }
  }
  const payants = parOffre.PRO + parOffre.GOLD;
  return { cabinets: reels.length, parOffre, mrr: Math.round(mrr), arr: Math.round(mrr * 12), essais, essaisQuiExpirent, enRetard, nouveaux30j, tauxConversion: reels.length ? Math.round((payants / reels.length) * 100) : 0 };
}
