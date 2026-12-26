// Offres affichées sur l'accueil et la page Abonnement. Les prix et les crédits IA viennent de la grille
// commerciale unique (src/lib/commercial/offres.ts) : un prix modifié là-bas change ici aussi.
import { CREDITS_IA_PAR_NIVEAU, LIMITES_GRATUIT, PRIX_GOLD, PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";

const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;
const parAn = (mensuel: number) => `${xof(prixAnnuel(mensuel))} par an et par utilisateur`;
const credits = (n: number) => `${n.toLocaleString("fr-FR")} crédits IA par mois`;

export const publicOffers = [
  {
    id: "gratuit", name: "Gratuit", audience: "Pour démarrer et essayer la plateforme", price: "Gratuit", annual: `${LIMITES_GRATUIT.utilisateurs} utilisateur · ${LIMITES_GRATUIT.dossiers} dossiers · sans limite pour les cabinets de l’Ordre`,
    features: ["Journal comptable SYSCOHADA et états", "Lecture des pièces, relevés bancaires et mobile money", "Système minimal de trésorerie et SYCEBNL", "Espace partagé avec chaque client", credits(CREDITS_IA_PAR_NIVEAU.gratuit)],
  },
  {
    id: "pro", name: "Pro", audience: "PME et cabinets", price: xof(PRIX_PRO), annual: parAn(PRIX_PRO), featured: true,
    features: ["Utilisateurs et dossiers sans limite", "Révision, clôture, liasse et passage fiscal", "TVA, déclarations, paie et immobilisations", "ONG, GIE et multisociété", "Facturation, missions, audit et portails clients", credits(CREDITS_IA_PAR_NIVEAU.pro)],
  },
  {
    id: "gold", name: "Gold · Agents IA", audience: "Cabinets et groupes avec agents IA", price: xof(PRIX_GOLD), annual: parAn(PRIX_GOLD),
    features: ["Tout Pro", "Agent analyste (chiffres vérifiés) et missions planifiées", "Agents de clôture, pointage, trésorerie et risques d’audit", "Collègue IA, agents personnalisés et connaissances du cabinet", "Audit de groupe et consolidation", credits(CREDITS_IA_PAR_NIVEAU.gold)],
  },
] as const;
