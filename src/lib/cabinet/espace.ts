import { SECTIONS_PAR_ROLE } from "@/lib/menu-role";

// Administration de l'espace par le cabinet : règles pures.

/** Sections du menu que le cabinet peut masquer (la section Plateforme reste toujours visible). */
export const SECTIONS_MENU = [
  "PILOTAGE DU CABINET", "CLIENTS & RELATION", "MISSIONS & HONORAIRES", "AGENTS IA", "PRODUCTION COMPTABLE",
  "CLÔTURE & ÉTATS FINANCIERS", "FISCALITÉ, PAIE & SOCIAL", "AUDIT & COMMISSARIAT AUX COMPTES",
  "GRANDES ENTREPRISES & GROUPES", "CONSEIL & STRATÉGIE", "TPE, MOBILE MONEY & FINTECH",
] as const;
export const SECTION_TOUJOURS_VISIBLE = "PLATEFORME, SÉCURITÉ & MIGRATION";
export const ROLES_MENU = ["EXPERT", "COLLABORATOR", "ASSISTANT"] as const;

export function sectionsValides(liste: unknown): string[] {
  return Array.isArray(liste) ? [...new Set(liste.filter((s): s is string => typeof s === "string" && (SECTIONS_MENU as readonly string[]).includes(s)))] : [];
}

/** Menu par rôle du cabinet : ses choix, sinon les valeurs par défaut de l'application. */
export function sectionsParRoleCabinet(valeur: unknown): Record<string, string[]> {
  const v = (valeur && typeof valeur === "object" ? valeur : {}) as Record<string, unknown>;
  return Object.fromEntries(ROLES_MENU.map((r) => [r, Array.isArray(v[r]) ? sectionsValides(v[r]) : SECTIONS_PAR_ROLE[r] ?? [...SECTIONS_MENU]]));
}

/** Sections à afficher pour un utilisateur : retire les sections masquées par le cabinet. */
export function sectionsVisibles(toutes: string[], masquees: string[], active?: string | null): string[] {
  return toutes.filter((s) => s === SECTION_TOUJOURS_VISIBLE || s === active || !masquees.includes(s));
}

// ── Préférences d'e-mails ──────────────────────────────────────────────

export const TYPES_EMAILS = {
  assistance: "Réponses de l'assistance Cabinet 360",
  abonnement: "Abonnement : échéances, paiements, relances",
  securite: "Alertes de sécurité du compte",
} as const;
export type TypeEmail = keyof typeof TYPES_EMAILS;

export function preferencesEmails(v: unknown): Record<TypeEmail, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(Object.keys(TYPES_EMAILS).map((k) => [k, o[k] !== false])) as Record<TypeEmail, boolean>;
}
export function veutEmail(v: unknown, type: TypeEmail): boolean { return preferencesEmails(v)[type]; }

// ── Démarrage de l'espace ──────────────────────────────────────────────

export type EtatEspace = {
  identiteComplete: boolean; adminAvec2fa: boolean; collegues: number; dossiers: number; ecritures: number;
  iaReglee: boolean; offrePayante: boolean; essai: boolean;
};
export type EtapeDemarrage = { id: string; titre: string; fait: boolean; lien: string };

export function etapesDemarrage(e: EtatEspace): EtapeDemarrage[] {
  return [
    { id: "identite", titre: "Compléter la fiche du cabinet (raison sociale, NINEA, adresse, n° d'Ordre)", fait: e.identiteComplete, lien: "/settings/cabinet" },
    { id: "2fa", titre: "Activer la double authentification", fait: e.adminAvec2fa, lien: "/settings/double-authentification" },
    { id: "equipe", titre: "Inviter un collaborateur", fait: e.collegues > 0, lien: "/settings/admin" },
    { id: "dossier", titre: "Créer un premier dossier client", fait: e.dossiers > 0, lien: "/clients" },
    { id: "reprise", titre: "Reprendre les données (balance, grand livre)", fait: e.ecritures > 0, lien: "/comptabilite/migration" },
    { id: "ia", titre: "Choisir le niveau d'IA et les règles du cabinet", fait: e.iaReglee, lien: "/settings/ai" },
    { id: "offre", titre: e.essai ? "Choisir une offre avant la fin de l'essai" : "Choisir l'offre adaptée", fait: e.offrePayante, lien: "/abonnement" },
  ];
}

// ── Invitations en lot ─────────────────────────────────────────────────

export type LigneInvitation = { firstName: string; lastName: string; email: string; role: "ADMIN" | "EXPERT" | "COLLABORATOR" | "ASSISTANT" };
const ROLES_TEXTE: Record<string, LigneInvitation["role"]> = { admin: "ADMIN", administrateur: "ADMIN", expert: "EXPERT", associe: "EXPERT", "associé": "EXPERT", collaborateur: "COLLABORATOR", collaborator: "COLLABORATOR", assistant: "ASSISTANT", assistante: "ASSISTANT" };

/** Lit des lignes « Prénom ; Nom ; e-mail ; rôle » (séparateur ; , ou tabulation). */
export function lireInvitations(texte: string): { lignes: LigneInvitation[]; erreurs: string[] } {
  const lignes: LigneInvitation[] = [], erreurs: string[] = [];
  texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
    const [prenom, nom, email, role] = l.split(/[;,\t]/).map((x) => x?.trim() ?? "");
    if (i === 0 && /mail/i.test(email ?? "") && !email.includes("@")) return; // ligne d'en-tête
    if (!prenom || !nom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email ?? "")) { erreurs.push(`Ligne ${i + 1} : prénom, nom et e-mail valides attendus`); return; }
    const r = role ? ROLES_TEXTE[role.toLowerCase()] : "COLLABORATOR";
    if (!r) { erreurs.push(`Ligne ${i + 1} : rôle « ${role} » inconnu (admin, expert, collaborateur, assistant)`); return; }
    if (lignes.some((x) => x.email.toLowerCase() === email.toLowerCase())) { erreurs.push(`Ligne ${i + 1} : adresse en double`); return; }
    lignes.push({ firstName: prenom, lastName: nom, email: email.toLowerCase(), role: r });
  });
  return { lignes, erreurs };
}
