// ─────────────────────────────────────────────────────────────────────────────
// Messagerie du cabinet — règles pures (visibilité, mentions, contenus).
//
// Trois sortes de conversations :
// • EQUIPE  : canaux du cabinet (#général, #fiscal…), publics pour tout le
//             personnel ou privés (membres seulement) ;
// • DIRECT  : messages directs entre collaborateurs, visibles des seuls membres ;
// • CLIENT  : une conversation par client, partagée avec lui sur son portail.
//             Les notes internes y restent invisibles du client.
// ─────────────────────────────────────────────────────────────────────────────

export type TypeCanal = "EQUIPE" | "DIRECT" | "CLIENT";

export type CanalVisible = { type: TypeCanal; prive: boolean; membresIds: string[] };

export const LONGUEUR_MAX_MESSAGE = 8000;
export const MAX_PIECES_JOINTES = 10;
export const EMOJIS_REACTION = ["👍", "✅", "👀", "🙏", "❤️", "😂"] as const;

/** Un collaborateur voit les canaux publics et clients du cabinet, et les privés ou directs dont il est membre. */
export function peutVoirCanal(canal: CanalVisible, userId: string): boolean {
  if (canal.type === "CLIENT") return true;
  if (canal.type === "EQUIPE" && !canal.prive) return true;
  return canal.membresIds.includes(userId);
}

export function validerContenu(brut: unknown): { ok: true; contenu: string } | { ok: false; erreur: string } {
  const contenu = typeof brut === "string" ? brut.replace(/\r\n/g, "\n").trim() : "";
  if (!contenu) return { ok: false, erreur: "Message vide." };
  if (contenu.length > LONGUEUR_MAX_MESSAGE) return { ok: false, erreur: `Message trop long (${LONGUEUR_MAX_MESSAGE} caractères maximum).` };
  return { ok: true, contenu };
}

export function validerNomCanal(brut: unknown): { ok: true; nom: string } | { ok: false; erreur: string } {
  const nom = typeof brut === "string" ? brut.trim().replace(/^#/, "").replace(/\s+/g, "-").toLowerCase() : "";
  if (nom.length < 2 || nom.length > 60) return { ok: false, erreur: "Nom de canal : 2 à 60 caractères." };
  if (!/^[\p{L}\p{N}_-]+$/u.test(nom)) return { ok: false, erreur: "Nom de canal : lettres, chiffres, tirets uniquement." };
  return { ok: true, nom };
}

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Mentions « @Prénom Nom », « @Prénom » (si sans ambiguïté), « @tous » / « @canal ».
 * Rend les identifiants des personnes mentionnées, sans doublon.
 */
export function extraireMentions(contenu: string, membres: { id: string; nom: string }[]): { ids: string[]; tous: boolean } {
  const texte = sansAccents(contenu);
  const tous = /(^|\s)@(tous|canal|everyone|all)\b/.test(texte);
  const ids = new Set<string>();
  const parPrenom = new Map<string, string[]>();
  for (const m of membres) {
    const prenom = sansAccents(m.nom.split(/\s+/)[0] ?? "");
    if (prenom) { const _l = parPrenom.get(prenom); if (_l) _l.push(m.id); else parPrenom.set(prenom, [m.id]); };
  }
  for (const m of membres) {
    const complet = sansAccents(m.nom.trim());
    if (complet && texte.includes(`@${complet}`)) { ids.add(m.id); continue; }
    const prenom = sansAccents(m.nom.split(/\s+/)[0] ?? "");
    const homonymes = parPrenom.get(prenom) ?? [];
    if (prenom && homonymes.length === 1 && new RegExp(`(^|\\s)@${prenom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(texte)) ids.add(m.id);
  }
  return { ids: [...ids], tous };
}

/** Aperçu court pour la liste des conversations. */
export function apercu(contenu: string, auteur: string): string {
  const une = contenu.replace(/\s+/g, " ").trim();
  return `${auteur} : ${une.length > 90 ? `${une.slice(0, 89)}…` : une}`;
}

/** Nom d'une conversation directe vue par un membre : les autres participants. */
export function nomDirect(membres: { id: string; nom: string }[], moi: string): string {
  const autres = membres.filter((m) => m.id !== moi).map((m) => m.nom);
  return autres.length ? autres.join(", ") : "Notes personnelles";
}

/** Bascule une réaction : { emoji: [userIds] }. */
export function basculerReaction(actuelles: unknown, emoji: string, userId: string): Record<string, string[]> {
  const base: Record<string, string[]> = {};
  if (actuelles && typeof actuelles === "object") {
    for (const [k, v] of Object.entries(actuelles as Record<string, unknown>)) if (Array.isArray(v)) base[k] = v.filter((x): x is string => typeof x === "string");
  }
  const liste = base[emoji] ?? [];
  base[emoji] = liste.includes(userId) ? liste.filter((x) => x !== userId) : [...liste, userId];
  if (base[emoji].length === 0) delete base[emoji];
  return base;
}

/** Clé de dédoublonnage d'une conversation directe (mêmes membres = même conversation). */
export function cleDirect(ids: string[]): string {
  return [...new Set(ids)].sort().join(":");
}
