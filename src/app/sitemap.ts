import type { MetadataRoute } from "next";

// Pages publiques seulement : l'application elle-même n'est jamais listée.
const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://expert-pi.vercel.app";
const PAGES = ["", "/tarifs", "/abonnement", "/decouvrir", "/outils", "/securite", "/partenaires", "/developpeurs", "/conditions", "/mentions-legales", "/confidentialite"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${BASE}${p}`, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.6 : 1 }));
}
