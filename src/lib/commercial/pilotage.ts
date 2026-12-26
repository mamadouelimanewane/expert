import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Pilotage commercial de la plateforme : règles pures (étapes, scores,
// risques, opportunités, désinscription, séquence d'accueil, parrainage).

export type MesuresCabinet = {
  statut: string;                 // TRIAL | ACTIVE | PAST_DUE | CANCELLED
  offre: "GRATUIT" | "PRO" | "GOLD";
  essai: boolean;                 // essai en cours
  payant: boolean;                // abonnement payé en cours
  utilisateurs: number;           // comptes actifs (hors clients)
  limiteUtilisateurs: number;
  dossiers: number;               // dossiers actifs
  limiteDossiers: number;
  joursDepuisConnexion: number | null;
  ecritures: number;              // total
  ecritures30: number;            // 30 derniers jours
  ecrituresPrec30: number;        // 30 jours précédents
  bulletins: number;
  documents: number;
  joursAvantFinEssai: number | null;
};

export type Etape = "PROSPECT" | "ESSAI" | "GRATUIT" | "PAYANT" | "A_RISQUE" | "PERDU";
export const ETAPES: { id: Etape; libelle: string }[] = [
  { id: "PROSPECT", libelle: "Prospects" }, { id: "ESSAI", libelle: "Essais" }, { id: "GRATUIT", libelle: "Gratuit" },
  { id: "PAYANT", libelle: "Payants" }, { id: "A_RISQUE", libelle: "À risque" }, { id: "PERDU", libelle: "Perdus" },
];

export type Score = { score: number; niveau: "chaud" | "tiede" | "froid"; manques: string[] };

/** Engagement d'un cabinet en essai (0 à 100) et ce qui lui manque pour en tirer parti. */
export function scoreEssai(m: MesuresCabinet): Score {
  let s = 0;
  const manques: string[] = [];
  const j = m.joursDepuisConnexion;
  if (j !== null && j <= 3) s += 25; else if (j !== null && j <= 7) { s += 15; manques.push("pas de connexion depuis plusieurs jours"); } else manques.push("ne se connecte plus");
  if (m.dossiers >= 3) s += 25; else if (m.dossiers >= 1) { s += 15; manques.push("un seul ou deux dossiers créés"); } else manques.push("aucun dossier créé : proposer une aide à la création ou à l'import");
  if (m.ecritures >= 10) s += 20; else if (m.ecritures >= 1) { s += 10; manques.push("peu d'écritures : proposer l'import d'une balance ou d'un relevé"); } else manques.push("aucune écriture saisie");
  if (m.utilisateurs >= 2) s += 15; else manques.push("seul utilisateur : suggérer d'inviter un collaborateur");
  if (m.documents + m.bulletins > 0) s += 15; else manques.push("n'a essayé ni les pièces ni la paie");
  return { score: s, niveau: s >= 60 ? "chaud" : s >= 30 ? "tiede" : "froid", manques };
}

export type Risque = { niveau: "eleve" | "moyen" | "faible"; points: number; raisons: string[] };

/** Risque de départ d'un cabinet actif (payant ou gratuit). */
export function risqueDepart(m: MesuresCabinet): Risque {
  let p = 0;
  const raisons: string[] = [];
  if (m.statut === "PAST_DUE") { p += 40; raisons.push("paiement en retard"); }
  const j = m.joursDepuisConnexion;
  if (j === null || j > 30) { p += 40; raisons.push("aucune connexion depuis plus de 30 jours"); }
  else if (j > 14) { p += 30; raisons.push("aucune connexion depuis plus de 14 jours"); }
  if (m.ecrituresPrec30 >= 10 && m.ecritures30 < m.ecrituresPrec30 / 2) { p += 25; raisons.push(`activité en baisse (${m.ecritures30} écritures sur 30 jours contre ${m.ecrituresPrec30})`); }
  if (m.utilisateurs === 0) { p += 20; raisons.push("plus aucun utilisateur actif"); }
  return { niveau: p >= 50 ? "eleve" : p >= 25 ? "moyen" : "faible", points: p, raisons };
}

/** Occasion de proposer une offre supérieure, ou null. */
export function opportunite(m: MesuresCabinet): string | null {
  if (m.offre === "GRATUIT" && !m.essai) {
    if (m.utilisateurs >= m.limiteUtilisateurs && m.dossiers >= m.limiteDossiers) return "au plafond de l'offre Gratuit (utilisateurs et dossiers)";
    if (m.dossiers >= m.limiteDossiers) return "au plafond des dossiers de l'offre Gratuit";
    if (m.utilisateurs >= m.limiteUtilisateurs && m.ecritures30 >= 20) return "utilisateur actif au plafond de l'offre Gratuit";
  }
  if (m.essai && scoreEssai(m).niveau === "chaud" && (m.joursAvantFinEssai ?? 99) <= 10) return "essai très utilisé qui se termine bientôt";
  if (m.offre === "PRO" && m.utilisateurs >= 8) return "équipe nombreuse : l'offre Gold peut convenir";
  return null;
}

export function etapeCabinet(m: MesuresCabinet): Etape {
  if (m.statut === "CANCELLED") return "PERDU";
  if (m.essai) return scoreEssai(m).niveau === "froid" && (m.joursAvantFinEssai ?? 99) <= 7 ? "A_RISQUE" : "ESSAI";
  if (risqueDepart(m).niveau === "eleve") return "A_RISQUE";
  return m.payant ? "PAYANT" : "GRATUIT";
}

// ── Désinscription des messages commerciaux ─────────────────────────────

const secret = () => process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "";

/** Jeton signé « type:id » (cabinet ou prospect) placé dans le lien de désinscription. */
export function jetonDesinscription(type: "cabinet" | "prospect", id: string, cle = secret()): string {
  const charge = Buffer.from(`${type}:${id}`).toString("base64url");
  const sig = createHmac("sha256", cle).update(`desinscription:${charge}`).digest("base64url").slice(0, 32);
  return `${charge}.${sig}`;
}

export function lireJetonDesinscription(jeton: string, cle = secret()): { type: "cabinet" | "prospect"; id: string } | null {
  const [charge, sig] = jeton.split(".");
  if (!charge || !sig || !cle) return null;
  const attendu = createHmac("sha256", cle).update(`desinscription:${charge}`).digest("base64url").slice(0, 32);
  if (sig.length !== attendu.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(attendu))) return null;
  const [type, id] = Buffer.from(charge, "base64url").toString().split(":");
  return (type === "cabinet" || type === "prospect") && id ? { type, id } : null;
}

export function piedDesinscription(lien: string): string {
  return `\n\n—\nVous recevez ce message parce que vous utilisez ou avez demandé à essayer Cabinet 360. Pour ne plus recevoir nos messages d'information : ${lien}`;
}

/** Remplace {{prenom}}, {{cabinet}}… dans un texte rédigé (l'IA ne reçoit jamais les noms). */
export function remplirVariables(texte: string, v: Record<string, string>): string {
  return texte.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => v[k] ?? "");
}

// ── Séquence d'accueil ───────────────────────────────────────────────────

export type EtapeSequence = { etape: number; jour: number; objet: string; texte: (pays: string) => string };

const aide = (pays: string) => pays === "CI" ? "les déclarations DGI de Côte d'Ivoire" : pays === "SN" ? "les déclarations DGID du Sénégal" : "les déclarations de votre pays";

export const SEQUENCE_ACCUEIL: EtapeSequence[] = [
  { etape: 1, jour: 1, objet: "Bienvenue dans Cabinet 360 : par où commencer", texte: () => "Bonjour {{prenom}},\n\nBienvenue dans Cabinet 360. Pour bien démarrer, le plus utile est de créer un premier dossier client puis d'importer sa balance ou son grand livre (menu Comptabilité › Reprise) : vous verrez tout de suite vos états et tableaux de bord.\n\nSi vous préférez, répondez à ce message : nous vous aidons à importer vos données." },
  { etape: 2, jour: 3, objet: "Gagnez du temps sur la saisie", texte: () => "Bonjour {{prenom}},\n\nDeux fonctions font gagner le plus de temps aux cabinets : l'import des relevés bancaires et la lecture des pièces (factures scannées) qui préparent les écritures pour vous. Vous gardez la main : chaque écriture proposée est à valider.\n\nVous pouvez aussi inviter un collaborateur depuis Paramètres › Utilisateurs." },
  { etape: 3, jour: 7, objet: "Paie, déclarations et liasse dans le même outil", texte: (pays) => `Bonjour {{prenom}},\n\nAu-delà de la comptabilité, Cabinet 360 prépare la paie de vos clients et de votre cabinet, ${aide(pays)} et la liasse. Ouvrez le module Paie ou Fiscalité depuis le menu pour les essayer sur un dossier.\n\nUne question ? Répondez simplement à ce message.` },
  { etape: 4, jour: -3, objet: "Votre essai se termine dans quelques jours", texte: () => "Bonjour {{prenom}},\n\nVotre essai de Cabinet 360 se termine dans quelques jours. Vos données restent conservées : le cabinet passe ensuite à l'offre Gratuit (1 utilisateur, 3 dossiers), et vous pouvez choisir Pro ou Gold à tout moment depuis la page Abonnement.\n\nSi vous souhaitez un temps de démonstration ou une aide avant de décider, répondez à ce message." },
];

/** Étape de la séquence due pour un cabinet, ou null. */
export function etapeSequenceDue(creeLe: Date, finEssai: Date | null, dejaFaite: number, maintenant = new Date()): EtapeSequence | null {
  const jours = Math.floor((maintenant.getTime() - creeLe.getTime()) / 86_400_000);
  for (const e of SEQUENCE_ACCUEIL) {
    if (e.etape <= dejaFaite) continue;
    if (e.jour > 0 && jours >= e.jour && jours <= e.jour + 3) return e;
    if (e.jour < 0 && finEssai) {
      const avant = Math.ceil((finEssai.getTime() - maintenant.getTime()) / 86_400_000);
      if (avant <= -e.jour && avant >= 0) return e;
    }
  }
  return null;
}

// ── Campagnes ──────────────────────────────────────────────────────────

export const SEGMENTS = [
  { id: "TOUS", libelle: "Tous les cabinets actifs" }, { id: "ESSAIS", libelle: "Cabinets en essai" }, { id: "GRATUIT", libelle: "Cabinets en offre Gratuit" },
  { id: "PAYANTS", libelle: "Cabinets payants" }, { id: "PROSPECTS", libelle: "Prospects (demande d'essai confirmée, non convertie)" },
] as const;
export type Segment = (typeof SEGMENTS)[number]["id"];

/** Thèmes saisonniers proposés : la date et le contenu exact sont fixés par l'opérateur. */
export const THEMES_SAISONNIERS = [
  "Préparer la clôture de l'exercice et les travaux d'inventaire",
  "Préparer la liasse et les états financiers annuels",
  "Échéances de déclarations fiscales et sociales du mois",
  "Démarrer l'année : paramétrer la paie et les nouveaux barèmes",
  "Rentrée : organiser les missions et le suivi des dossiers",
];

export function segmentValide(s: string): s is Segment { return SEGMENTS.some((x) => x.id === s); }

// ── Parrainage ─────────────────────────────────────────────────────────

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function nouveauCodeParrainage(): string {
  const o = randomBytes(8);
  return Array.from(o, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
export function codeParrainageValide(c: string | null | undefined): boolean { return !!c && /^[A-HJ-NP-Z2-9]{8}$/.test(c); }

/** Masque une adresse pour la trace des envois : a***@domaine.sn */
export function masquer(email: string): string {
  const [l, d] = email.toLowerCase().split("@");
  return `${(l ?? "").slice(0, 1)}***@${d ?? ""}`;
}
