import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { visionConfiguree } from "@/lib/ocr-vision";
import { contexteIA, enregistrerConsommation, MESSAGE_SECOURS_REFUSE, niveauDuCabinet, secoursAutorise, verifierCredits } from "@/lib/ia/compteur";
import { MODELES_ANTHROPIC, type NiveauIA } from "@/lib/ia/tarification";
import { anthropicIndisponible, completerDeepSeek } from "@/lib/llm";

// ─────────────────────────────────────────────────────────────────────────────
// Appels d'offres — IA : lecture d'un avis ou de termes de référence, et
// rédaction d'une première version de l'offre technique. L'IA n'invente ni
// référence, ni expert, ni chiffre : elle n'utilise que ce que le cabinet a
// enregistré et signale « [À COMPLÉTER] » le reste. Le collaborateur relit tout.
// ─────────────────────────────────────────────────────────────────────────────

type UsageAnthropic = { model: string; usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } };
async function compter(fonction: string, niveau: NiveauIA, r: UsageAnthropic, ctx: Awaited<ReturnType<typeof contexteIA>>) {
  const u = r.usage;
  await enregistrerConsommation({
    fonction, fournisseur: "anthropic", modele: r.model, niveau,
    jetonsEntree: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
    jetonsSortie: u.output_tokens,
  }, ctx);
}

export const iaConfiguree = () => visionConfiguree() || !!process.env.DEEPSEEK_API_KEY;

/**
 * Repli sur DeepSeek (texte seulement) quand Anthropic n'est pas configuré ou
 * refuse la requête (crédits épuisés, clé refusée, surcharge). La réponse est
 * validée par le même schéma : un JSON incomplet est rejeté, jamais complété.
 */
async function viaDeepSeek<T>(schema: z.ZodType<T>, systeme: string, utilisateur: string, modele: string, maxTokens: number, fonction: string): Promise<Resultat<T>> {
  if (!process.env.DEEPSEEK_API_KEY) return { ok: false, message: "IA indisponible : crédits Anthropic épuisés et DeepSeek non configuré (DEEPSEEK_API_KEY)." };
  if (!(await secoursAutorise((await contexteIA()).cabinetId))) return { ok: false, message: MESSAGE_SECOURS_REFUSE };
  try {
    const texte = await completerDeepSeek(`${systeme}\n\nFormat de réponse — un objet JSON exactement de cette forme :\n${modele}`, utilisateur, maxTokens, true, fonction);
    const lu = schema.safeParse(JSON.parse(texte));
    if (!lu.success) { console.error("DeepSeek : JSON non conforme", lu.error.issues.slice(0, 3)); return { ok: false, message: "L'IA de secours a produit une réponse incomplète : réessayez." }; }
    return { ok: true, valeur: lu.data };
  } catch (e) {
    console.error("DeepSeek :", e instanceof Error ? e.message.slice(0, 200) : e);
    return { ok: false, message: "IA de secours (DeepSeek) indisponible." };
  }
}

const MODELE_AVIS = `{"titre": "…", "acheteur": "…", "bailleur": "… ou null", "pays": "SN", "typeMission": "AUDIT|CAC|CONSEIL|INVENTAIRE|ASSISTANCE_COMPTABLE|EVALUATION|FORMATION|AUTRE", "reference": "… ou null", "dateLimite": "AAAA-MM-JJTHH:MM ou null", "montantEstime": nombre ou null, "dureeJours": nombre ou null, "referencesExigees": nombre ou null, "anneesReference": nombre ou null, "expertsCles": [{"profil": "…", "anneesMin": nombre ou null}], "piecesExigees": [{"libelle": "…", "type": "ATTESTATION_FISCALE|ATTESTATION_SOCIALE|INSCRIPTION_ORDRE|ASSURANCE_RC|RCCM|NINEA|STATUTS|BILAN|AUTRE|OFFRE"}], "remarques": "…"}`;
const MODELE_OFFRE = `{"sections": [{"titre": "…", "contenu": "…"}], "aCompleter": ["…"]}`;

const AvisSchema = z.object({
  titre: z.string().describe("Intitulé de la mission"),
  acheteur: z.string().describe("Autorité contractante / maître d'ouvrage"),
  bailleur: z.string().nullable().describe("Bailleur de fonds s'il est cité (Banque mondiale, BAD, AFD, UE…), sinon null"),
  pays: z.string().describe("Code pays ISO à 2 lettres, SN par défaut"),
  typeMission: z.enum(["AUDIT", "CAC", "CONSEIL", "INVENTAIRE", "ASSISTANCE_COMPTABLE", "EVALUATION", "FORMATION", "AUTRE"]),
  reference: z.string().nullable().describe("Numéro de l'avis ou du dossier"),
  dateLimite: z.string().nullable().describe("Date et heure limite de dépôt au format ISO 8601 (AAAA-MM-JJTHH:MM), null si absente"),
  montantEstime: z.number().nullable().describe("Budget en FCFA s'il est indiqué, sinon null"),
  dureeJours: z.number().nullable().describe("Durée de la mission en jours calendaires si indiquée"),
  referencesExigees: z.number().nullable().describe("Nombre de missions similaires exigées"),
  anneesReference: z.number().nullable().describe("Période en années sur laquelle les références sont comptées"),
  expertsCles: z.array(z.object({ profil: z.string(), anneesMin: z.number().nullable() })).describe("Experts clés exigés"),
  piecesExigees: z.array(z.object({
    libelle: z.string(),
    type: z.enum(["ATTESTATION_FISCALE", "ATTESTATION_SOCIALE", "INSCRIPTION_ORDRE", "ASSURANCE_RC", "RCCM", "NINEA", "STATUTS", "BILAN", "AUTRE", "OFFRE"]),
  })).describe("Pièces à fournir ; OFFRE pour les pièces que le cabinet rédige (lettre, offres, CV, attestations de références)"),
  remarques: z.string().describe("Points d'attention : garantie de soumission, critères éliminatoires, mode de dépôt, langue…"),
});
export type AvisLu = z.infer<typeof AvisSchema>;

const OffreSchema = z.object({
  sections: z.array(z.object({ titre: z.string(), contenu: z.string() })),
  aCompleter: z.array(z.string()).describe("Informations manquantes que le cabinet doit fournir"),
});
export type OffreRedigee = z.infer<typeof OffreSchema>;

const CONSIGNE_OFFRE = [
        "Tu rédiges en français la première version de l'offre technique d'un cabinet d'expertise comptable de l'espace OHADA répondant à un appel d'offres.",
        "Sections attendues, dans cet ordre : « Compréhension de la mission et des termes de référence », « Approche méthodologique », « Plan de travail et calendrier », « Organisation et équipe proposée », « Références pertinentes du cabinet », « Assurance qualité, indépendance et confidentialité ».",
        "Règles strictes : n'utilise QUE les références et les experts fournis ; n'invente aucun nom, aucun chiffre, aucune référence, aucun diplôme. Là où une information manque, écris « [À COMPLÉTER : …] » et ajoute-la à la liste aCompleter.",
        "Cite les normes pertinentes sans en inventer (normes ISA et normes de l'Ordre pour l'audit, SYSCOHADA révisé, procédures du bailleur s'il est cité).",
        "Style : professionnel, précis, sans formules creuses ; méthodologie adaptée aux termes de référence fournis, pas générique.",
      ].join("\n");

type Resultat<T> = { ok: true; valeur: T } | { ok: false; message: string };

function erreur(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "Clé ANTHROPIC_API_KEY refusée : vérifiez-la dans Vercel.";
  if (e instanceof Anthropic.RateLimitError) return "Quota de l'IA atteint : réessayez dans un instant.";
  if (e instanceof Anthropic.APIError) {
    if (/credit balance/i.test(e.message)) return "Le compte Anthropic n'a plus de crédits.";
    console.error("Appels d'offres IA :", e.status, e.message);
    return `IA indisponible (erreur ${e.status}).`;
  }
  console.error("Appels d'offres IA :", e);
  return "IA indisponible.";
}

export async function lireAvis(texte: string, aujourdHui = new Date()): Promise<Resultat<AvisLu>> {
  if (!iaConfiguree()) return { ok: false, message: "IA non configurée : renseignez ANTHROPIC_API_KEY ou DEEPSEEK_API_KEY." };
  const systeme = `Tu lis des avis d'appel d'offres et des termes de référence pour un cabinet d'expertise comptable d'Afrique de l'Ouest. Extrais fidèlement les informations demandées, sans rien inventer : si une information est absente, mets null. Nous sommes le ${aujourdHui.toISOString().slice(0, 10)} ; une date sans année est dans l'année à venir la plus proche.`;
  const utilisateur = `Voici l'avis ou les termes de référence :\n\n${texte.slice(0, 60_000)}`;
  if (!visionConfiguree()) return viaDeepSeek(AvisSchema, systeme, utilisateur, MODELE_AVIS, 4000, "ao-lecture-avis");
  try {
    const ctx = await contexteIA();
    await verifierCredits(ctx.cabinetId);
    const r = await new Anthropic().messages.parse({
      model: MODELES_ANTHROPIC.economique,
      max_tokens: 4000,
      system: `Tu lis des avis d'appel d'offres et des termes de référence pour un cabinet d'expertise comptable d'Afrique de l'Ouest. Extrais fidèlement les informations demandées, sans rien inventer : si une information est absente, mets null. Nous sommes le ${aujourdHui.toISOString().slice(0, 10)} ; une date sans année est dans l'année à venir la plus proche.`,
      output_config: { format: zodOutputFormat(AvisSchema) },
      messages: [{ role: "user", content: `Voici l'avis ou les termes de référence :\n\n${texte.slice(0, 60_000)}` }],
    });
    await compter("ao-lecture-avis", "economique", r, ctx);
    if (r.stop_reason === "refusal" || !r.parsed_output) return { ok: false, message: "L'IA n'a pas pu lire cet avis." };
    return { ok: true, valeur: r.parsed_output };
  } catch (e) {
    if (anthropicIndisponible(e) && process.env.DEEPSEEK_API_KEY) return viaDeepSeek(AvisSchema, systeme, utilisateur, MODELE_AVIS, 4000, "ao-lecture-avis");
    return { ok: false, message: erreur(e) };
  }
}

export async function redigerOffreTechnique(contexte: {
  cabinet: string; titre: string; acheteur: string; bailleur: string | null; termesReference: string;
  references: { intitule: string; client: string; annee: number; bailleur: string | null; description: string | null }[];
  experts: { nom: string; titre: string; anneesExperience: number; competences: string[] }[];
  dureeJours: number | null;
}): Promise<Resultat<OffreRedigee>> {
  if (!iaConfiguree()) return { ok: false, message: "IA non configurée : renseignez ANTHROPIC_API_KEY ou DEEPSEEK_API_KEY." };
  const systemeOffre = CONSIGNE_OFFRE;
  const utilisateurOffre = JSON.stringify({
    cabinet: contexte.cabinet, mission: contexte.titre, autoriteContractante: contexte.acheteur, bailleur: contexte.bailleur,
    dureeJours: contexte.dureeJours, termesDeReference: contexte.termesReference.slice(0, 60_000),
    referencesDuCabinet: contexte.references, expertsDuCabinet: contexte.experts,
  });
  if (!visionConfiguree()) return viaDeepSeek(OffreSchema, systemeOffre, utilisateurOffre, MODELE_OFFRE, 8000, "ao-redaction-offre");
  try {
    const ctx = await contexteIA();
    await verifierCredits(ctx.cabinetId);
    const niveau = await niveauDuCabinet(ctx.cabinetId);
    const r = await new Anthropic().messages.parse({
      model: MODELES_ANTHROPIC[niveau],
      max_tokens: 12000,
      system: systemeOffre,
      output_config: { format: zodOutputFormat(OffreSchema), ...(niveau === "premium" ? { effort: "high" as const } : {}) },
      messages: [{ role: "user", content: utilisateurOffre }],
    });
    await compter("ao-redaction-offre", niveau, r, ctx);
    if (r.stop_reason === "refusal" || !r.parsed_output) return { ok: false, message: "L'IA n'a pas pu rédiger l'offre." };
    return { ok: true, valeur: r.parsed_output };
  } catch (e) {
    if (anthropicIndisponible(e) && process.env.DEEPSEEK_API_KEY) return viaDeepSeek(OffreSchema, systemeOffre, utilisateurOffre, MODELE_OFFRE, 8000, "ao-redaction-offre");
    return { ok: false, message: erreur(e) };
  }
}
