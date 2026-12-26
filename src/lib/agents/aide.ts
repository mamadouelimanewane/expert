// Assistant d'aide : trouve les écrans et parcours qui répondent à une question en langage courant.
import { PARCOURS, TOUS_ECRANS_UNIVERS, universParId, type Parcours } from "@/lib/navigation/univers";

const VIDES = new Set(["comment", "faire", "fais", "faut", "peut", "peux", "pour", "avec", "dans", "quel", "quelle", "quels", "quelles", "est", "les", "des", "une", "mon", "mes", "mon", "son", "ses", "sur", "par", "que", "qui", "quoi", "ou", "où", "je", "on", "le", "la", "un", "de", "du", "et", "à", "au", "aux", "en", "ce", "cette", "il", "elle", "nous", "vous", "voir", "trouver", "veux", "voudrais", "aimerais", "besoin", "client", "dossier"]);
// Synonymes métier : la question emploie souvent un autre mot que l'écran.
const SYNONYMES: Record<string, string[]> = {
  salair: ["paie", "bulletin"], salari: ["paie", "bulletin"], bulletin: ["paie"], declar: ["declaration", "obligation"], depos: ["depot", "declaration"],
  banqu: ["bancaire", "releve", "rapprochement"], relev: ["bancaire", "releve"], factur: ["facturation", "facture"], honorair: ["facturation", "honoraires"],
  impot: ["fiscalite", "fiscal"], fiscal: ["fiscalite"], bilan: ["etats", "financiers", "bilan"], liass: ["liasse"], clotur: ["cloture"], saisi: ["journal", "saisie", "ecriture"],
  ecritur: ["journal", "ecriture"], piece: ["pieces", "collecte", "justificatif"], justif: ["pieces", "justificatif"], tresor: ["tresorerie", "previsionnel"], wave: ["mobile", "money"], orang: ["mobile", "money"],
  blanchi: ["connaissance", "vigilance", "kyc"], audit: ["audit", "commissaire"], lettr: ["lettre", "mission"], signat: ["signature"], nouveau: ["nouveau", "creer"], relanc: ["relance", "recouvrement"],
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const racine = (m: string) => m.slice(0, 5);

export function motsQuestion(question: string): string[] {
  const base = norm(question).split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !VIDES.has(m));
  const etendus = new Set(base);
  for (const m of base) for (const [cle, syn] of Object.entries(SYNONYMES)) if (m.startsWith(cle) || cle.startsWith(racine(m))) syn.forEach((s) => etendus.add(s));
  return [...etendus];
}

function score(texte: string, mots: string[]) {
  const cibles = norm(texte).split(/[^a-z0-9]+/).filter(Boolean);
  return mots.reduce((s, m) => s + (cibles.some((c) => c === m) ? 2 : cibles.some((c) => c.length > 3 && racine(c) === racine(m)) ? 1 : 0), 0);
}

export type ReponseAide = { ecrans: { href: string; label: string; desc?: string; univers: string; groupe: string }[]; parcours: Parcours[] };

export function chercherAide(question: string): ReponseAide {
  const mots = motsQuestion(question);
  if (!mots.length) return { ecrans: [], parcours: [] };
  const ecrans = TOUS_ECRANS_UNIVERS.map((x) => ({ x, s: score(x.label, mots) * 2 + score(`${x.desc ?? ""} ${x.groupe}`, mots) }))
    .filter((e) => e.s >= 2).sort((a, b) => b.s - a.s).slice(0, 6)
    .map(({ x }) => ({ href: x.href, label: x.label, desc: x.desc, univers: universParId(x.univers)?.titre ?? "", groupe: x.groupe }));
  const parcours = PARCOURS.map((p) => ({ p, s: score(p.titre, mots) * 2 + score(`${p.pour} ${p.etapes.map((e) => e.titre).join(" ")}`, mots) }))
    .filter((e) => e.s >= 3).sort((a, b) => b.s - a.s).slice(0, 2).map(({ p }) => p);
  return { ecrans, parcours };
}
