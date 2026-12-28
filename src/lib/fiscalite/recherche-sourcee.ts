// ─────────────────────────────────────────────────────────────────────────────
// Assistant fiscal sourcé : recherche dans les textes que le cabinet a déposés
// (Code général des impôts, Actes uniformes OHADA, conventions fiscales,
// circulaires, notes internes), puis réponse rédigée UNIQUEMENT à partir des
// passages retrouvés, chacun cité [1], [2]… avec sa référence.
//
// Aucun texte de loi n'est fourni par l'application : le cabinet charge les
// versions qu'il tient à jour. Si aucun passage ne répond, l'assistant le dit
// au lieu d'improviser.
// ─────────────────────────────────────────────────────────────────────────────

export type Texte = { id: string; titre: string; source: string; reference: string | null; contenu: string; url: string | null; version?: string | null; verifieLe?: Date | string | null };
export type Passage = { texteId: string; titre: string; source: string; reference: string | null; url: string | null; extrait: string; score: number; version?: string | null; verifieLe?: Date | string | null };

export type Fraicheur = { statut: "VERIFIE" | "A_REVERIFIER" | "NON_VERIFIE"; libelle: string };

/** Un texte vérifié il y a plus d'un an (une loi de finances au moins est passée) est à revérifier. */
export function fraicheur(verifieLe: Date | string | null | undefined, maintenant = new Date()): Fraicheur {
  if (!verifieLe) return { statut: "NON_VERIFIE", libelle: "Non vérifié par un expert" };
  const d = new Date(verifieLe);
  const jours = Math.floor((maintenant.getTime() - d.getTime()) / 86_400_000);
  const quand = d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
  return jours > 365 ? { statut: "A_REVERIFIER", libelle: `Vérifié le ${quand} — à revérifier` } : { statut: "VERIFIE", libelle: `Vérifié le ${quand}` };
}

const VIDES = new Set("a au aux avec ce ces dans de des du elle en et est il ils la le les leur lui mais me ne ni nous on ou par pas pour qu que qui sa se ses son sont sur ta te tes ton tu un une vos votre vous y d l s c n m j quel quelle quels quelles comment combien quand quoi est-ce faut doit peut-on".split(" "));

export function mots(texte: string): string[] {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ").split(" ").filter((m) => m.length > 1 && !VIDES.has(m))
    .map((m) => (m.length > 4 ? m.replace(/(ements|ement|ations|ation|ables|able|ites|ite|es|s|e)$/, "") : m));
}

/** Découpe un texte en passages : par article quand il y en a, sinon par paragraphes d'environ 900 caractères. */
export function decouper(contenu: string): string[] {
  const propre = contenu.replace(/\r/g, "").trim();
  const parArticle = propre.split(/\n(?=\s*(?:Article|Art\.)\s+[\dLRA][\w\-.]*)/i).map((x) => x.trim()).filter(Boolean);
  const blocs = parArticle.length > 1 ? parArticle : propre.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const passages: string[] = [];
  let courant = "";
  for (const b of blocs) {
    if (b.length > 1800) {
      if (courant) { passages.push(courant); courant = ""; }
      for (let i = 0; i < b.length; i += 1500) passages.push(b.slice(Math.max(0, i - 150), i + 1500));
    } else if ((courant + "\n\n" + b).length > 1200 && courant) { passages.push(courant); courant = b; }
    else courant = courant ? `${courant}\n\n${b}` : b;
  }
  if (courant) passages.push(courant);
  return passages;
}

// Sigles courants → mots du texte de loi, pour retrouver les passages rédigés en toutes lettres.
const SIGLES: Record<string, string> = {
  tva: "taxe valeur ajoutee", is: "impot societes", irpp: "impot revenu personnes physiques", ir: "impot revenu",
  brs: "retenue source", vrs: "versement reparateur salaires", cfce: "contribution forfaitaire charge employeur",
  imf: "impot minimum forfaitaire", trimf: "taxe representative impot minimum fiscal", cgi: "code general impots",
  lpf: "livre procedures fiscales", dgid: "direction generale impots domaines", auscgie: "acte uniforme societes commerciales groupement interet economique",
  ipres: "institution prevoyance retraite", css: "caisse securite sociale",
};

/** Classement BM25 des passages pour la question. */
export function rechercher(textes: Texte[], question: string, k = 8): Passage[] {
  const brut = mots(question);
  const q = [...new Set([...brut, ...brut.flatMap((m) => (SIGLES[m] ? mots(SIGLES[m]) : []))])];
  if (!q.length) return [];
  const passages = textes.flatMap((t) => decouper(t.contenu).map((extrait) => ({ t, extrait, m: mots(extrait) })));
  if (!passages.length) return [];
  const N = passages.length;
  const longueurMoyenne = passages.reduce((s, p) => s + p.m.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const p of passages) for (const m of new Set(p.m)) if (q.includes(m)) df.set(m, (df.get(m) ?? 0) + 1);
  const k1 = 1.4, b = 0.75;
  const notes = passages.map((p) => {
    const tf = new Map<string, number>();
    for (const m of p.m) if (q.includes(m)) tf.set(m, (tf.get(m) ?? 0) + 1);
    let score = 0;
    for (const m of q) {
      const f = tf.get(m) ?? 0;
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(m) ?? 0) + 0.5) / ((df.get(m) ?? 0) + 0.5)) + 0.1;
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * p.m.length) / longueurMoyenne)));
    }
    // Bonus si un numéro d'article ou un taux cité dans la question figure tel quel.
    for (const n of question.match(/\b\d+(?:[.,]\d+)?\s*%?|\b[LR]\.?\s?\d+\b/g) ?? []) if (p.extrait.includes(n.trim())) score += 1.5;
    return { texteId: p.t.id, titre: p.t.titre, source: p.t.source, reference: p.t.reference, url: p.t.url, version: p.t.version ?? null, verifieLe: p.t.verifieLe ?? null, extrait: p.extrait, score };
  });
  return notes.filter((n) => n.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

export const SYSTEME_FISCAL = `Tu es l'assistant de recherche fiscale et juridique d'un cabinet d'expertise comptable de l'espace OHADA.
Règles impératives :
- Tu réponds UNIQUEMENT à partir des passages numérotés fournis. Tu n'utilises aucune connaissance extérieure pour les taux, seuils, délais, articles ou sanctions.
- Chaque affirmation est suivie de sa citation entre crochets, par exemple [1] ou [2][4].
- Si les passages ne permettent pas de répondre, ou seulement en partie, tu le dis clairement et tu indiques quel texte il faudrait ajouter à la base.
- Si deux passages se contredisent (versions différentes d'un texte), tu le signales et tu privilégies la version la plus récente indiquée.
- Si un passage est marqué « non vérifié » ou « à revérifier », tu le précises à côté de la citation.
- Réponse en français, structurée : réponse courte d'abord, puis le détail, puis les points d'attention. Pas plus de 350 mots.`;

export function messageUtilisateur(question: string, passages: Passage[]): string {
  const blocs = passages.map((p, i) => `[${i + 1}] ${p.titre}${p.reference ? ` — ${p.reference}` : ""}${p.version ? ` — version : ${p.version}` : ""} (${p.source} ; ${fraicheur(p.verifieLe).libelle.toLowerCase()})\n${p.extrait}`).join("\n\n---\n\n");
  return `Passages de la base documentaire du cabinet :\n\n${blocs}\n\nQuestion : ${question}`;
}

/** Numéros de citation réellement présents dans la réponse, pour n'afficher que les sources utilisées. */
export function citationsUtilisees(reponse: string, nombre: number): number[] {
  const vus = new Set<number>();
  for (const m of reponse.matchAll(/\[(\d{1,2})\]/g)) { const n = Number(m[1]); if (n >= 1 && n <= nombre) vus.add(n); }
  return [...vus].sort((a, b) => a - b);
}
