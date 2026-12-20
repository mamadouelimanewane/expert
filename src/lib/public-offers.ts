export const publicOffers = [
  {
    id: "cabinet", name: "Accès cabinet", audience: "Cabinets inscrits à l’Ordre et centres de gestion agréés", price: "Gratuit", annual: "Sur justificatif · sans limite de dossiers",
    features: ["Tenue multi-dossiers et collecte des pièces", "Balance, états financiers et liasse SYSCOHADA", "Migration depuis Sage, Odoo, FEC ou Excel", "Espace partagé avec chaque client", "1 000 crédits IA par mois"],
  },
  {
    id: "essentiel", name: "Essentiel", audience: "TPE, entreprenants et commerçants", price: "5 000 XOF", annual: "50 000 XOF par an et par utilisateur",
    features: ["Cahier de caisse et trésorerie", "Lecture des pièces par photo ou WhatsApp", "Relevés Wave et Orange Money", "Livres simplifiés et calcul de la CGU", "Espace partagé avec l’expert-comptable", "500 crédits IA par mois"],
  },
  {
    id: "pro", name: "Pro", audience: "PME et collaborateurs de cabinet", price: "10 000 XOF", annual: "100 000 XOF par an et par utilisateur", featured: true,
    features: ["Tout Essentiel", "Production, révision, clôture et états financiers", "SYCEBNL, secteur public, GIE et coopératives", "Fiscalité, facturation électronique et paie", "Facturation, missions et honoraires", "Audit CAC, messagerie et portails clients", "2 000 crédits IA par mois"],
  },
  {
    id: "complet", name: "Complet · Agents IA", audience: "Cabinets et entreprises avec agents IA", price: "50 000 XOF", annual: "500 000 XOF par an et par utilisateur",
    features: ["Tout Pro", "Agents de clôture, pointage et risques d’audit", "Demandes clients et relances assistées", "Collègue IA et agents personnalisés", "Audit de groupe et consolidation", "Benchmark du portefeuille", "20 000 crédits IA par mois"],
  },
 ] as const;
