// ─────────────────────────────────────────────────────────────────────────────
// Boîte mail de l'équipe : chaque e-mail entrant est rattaché au dossier du
// client qui l'envoie (adresse exacte, sinon domaine de l'entreprise), classé
// par nature et signalé s'il est urgent. Règles transparentes, sans IA : le
// collaborateur voit pourquoi un message est arrivé dans une catégorie.
// ─────────────────────────────────────────────────────────────────────────────

export const CATEGORIES = {
  PIECES: "Pièces et documents",
  FISCAL: "Fiscal et social",
  HONORAIRES: "Honoraires et paiements",
  RDV: "Rendez-vous",
  JURIDIQUE: "Juridique",
  AUTRE: "Autre",
} as const;
export type Categorie = keyof typeof CATEGORIES;

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const REGLES: [Categorie, RegExp][] = [
  ["FISCAL", /\b(tva|impots?|dgid|declaration|liasse|patente|cfce|vrs|brs|ipres|css|cotisation|bulletin|paie|salaire|controle fiscal|redressement|avis de verification)\b/],
  ["HONORAIRES", /\b(facture d'honoraires|honoraires|reglement|paiement|virement effectue|relance de paiement|devis|proposition)\b/],
  ["RDV", /\b(rendez-vous|rdv|reunion|disponibilit|visio|appel|rencontre)\b/],
  ["JURIDIQUE", /\b(assemblee|ag |statuts|proces-verbal|pv|cession de parts|augmentation de capital|greffe|rccm)\b/],
  ["PIECES", /\b(ci-joint|ci joint|piece jointe|en piece|releve|facture|recu|justificatif|scan|document|bordereau)\b/],
];
const URGENT = /\b(urgent|urgence|au plus vite|asap|mise en demeure|huissier|controle fiscal|avis de verification|redressement|penalite|delai de reponse|aujourd'hui|avant demain)\b/;

export function categoriser(sujet: string, corps: string): { categorie: Categorie; urgence: boolean; motif: string } {
  const t = norm(`${sujet} \n ${corps.slice(0, 3000)}`);
  const sujetN = norm(sujet);
  // Le sujet pèse plus que le corps.
  for (const [c, r] of REGLES) if (r.test(sujetN)) return { categorie: c, urgence: URGENT.test(t), motif: `sujet : « ${sujetN.match(r)?.[0]} »` };
  for (const [c, r] of REGLES) if (r.test(t)) return { categorie: c, urgence: URGENT.test(t), motif: `message : « ${t.match(r)?.[0]} »` };
  return { categorie: "AUTRE", urgence: URGENT.test(t), motif: "aucune règle" };
}

const WEBMAILS = new Set(["gmail.com", "yahoo.fr", "yahoo.com", "hotmail.com", "hotmail.fr", "outlook.com", "outlook.fr", "live.fr", "icloud.com", "orange.sn", "aol.com", "protonmail.com"]);

/** Dossier client de l'expéditeur : adresse exacte d'abord, puis domaine d'entreprise (jamais un webmail). */
export function rattacherClient(adresse: string | null, clients: { id: string; email: string | null }[]): { clientId: string | null; par: "ADRESSE" | "DOMAINE" | null } {
  if (!adresse || !adresse.includes("@")) return { clientId: null, par: null };
  const a = adresse.trim().toLowerCase();
  const exact = clients.find((c) => c.email?.trim().toLowerCase() === a);
  if (exact) return { clientId: exact.id, par: "ADRESSE" };
  const domaine = a.split("@")[1];
  if (!domaine || WEBMAILS.has(domaine)) return { clientId: null, par: null };
  const memes = clients.filter((c) => c.email?.trim().toLowerCase().endsWith(`@${domaine}`));
  return memes.length === 1 ? { clientId: memes[0].id, par: "DOMAINE" } : { clientId: null, par: null };
}

/** Adresse dans « Nom <adresse> » ou adresse seule. */
export function adresseDe(expediteur: string): string | null {
  const m = expediteur.match(/<([^>]+@[^>]+)>/) ?? expediteur.match(/([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/);
  return m ? m[1].trim().toLowerCase() : null;
}
