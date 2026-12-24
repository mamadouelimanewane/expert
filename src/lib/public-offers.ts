// Offres affichées sur l'accueil et la page Abonnement. Les prix et les crédits IA viennent de la grille
// commerciale unique (src/lib/commercial/offres.ts) : un prix modifié là-bas change ici aussi.
import { CREDITS_IA_PAR_NIVEAU, PRIX_COMPLET, PRIX_ESSENTIEL, PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";

const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;
const parAn = (mensuel: number) => `${xof(prixAnnuel(mensuel))} par an et par utilisateur`;
const credits = (n: number) => `${n.toLocaleString("fr-FR")} crédits IA par mois`;

export const publicOffers = [
  {
    id: "cabinet", name: "Accès cabinet", audience: "Cabinets inscrits à l’Ordre et centres de gestion agréés", price: "Gratuit", annual: "Sur justificatif · sans limite de dossiers",
    features: ["Tenue multi-dossiers et collecte des pièces", "Balance, états financiers et liasse SYSCOHADA", "Migration depuis Sage, Odoo, FEC ou Excel", "Espace partagé avec chaque client", credits(CREDITS_IA_PAR_NIVEAU.gratuit)],
  },
  {
    id: "essentiel", name: "Essentiel", audience: "TPE, entreprenants et commerçants", price: xof(PRIX_ESSENTIEL), annual: parAn(PRIX_ESSENTIEL),
    features: ["Cahier de caisse et trésorerie", "Lecture des pièces par photo ou WhatsApp", "Relevés Wave et Orange Money", "Livres simplifiés et calcul de la CGU", "Espace partagé avec l’expert-comptable", credits(CREDITS_IA_PAR_NIVEAU.essentiel)],
  },
  {
    id: "pro", name: "Pro", audience: "PME et collaborateurs de cabinet", price: xof(PRIX_PRO), annual: parAn(PRIX_PRO), featured: true,
    features: ["Tout Essentiel", "Production, révision, clôture et états financiers", "SYCEBNL, secteur public, GIE et coopératives", "Fiscalité, facturation électronique et paie", "Facturation, missions et honoraires", "Audit CAC, messagerie et portails clients", credits(CREDITS_IA_PAR_NIVEAU.pro)],
  },
  {
    id: "complet", name: "Complet · Agents IA", audience: "Cabinets et entreprises avec agents IA", price: xof(PRIX_COMPLET), annual: parAn(PRIX_COMPLET),
    features: ["Tout Pro", "Agents de clôture, pointage et risques d’audit", "Demandes clients et relances assistées", "Collègue IA et agents personnalisés", "Audit de groupe et consolidation", "Benchmark du portefeuille", credits(CREDITS_IA_PAR_NIVEAU.complet)],
  },
] as const;
