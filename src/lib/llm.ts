import Anthropic from "@anthropic-ai/sdk";
import { avecConsignes, consignesDuCabinet } from "@/lib/ia/consignes";
import prisma from "./prisma";
import { contexteIA, enregistrerConsommation, MESSAGE_SECOURS_REFUSE, niveauDuCabinet, secoursAutorise, verifierCredits } from "./ia/compteur";
import { MODELE_DEEPSEEK, MODELES_ANTHROPIC, masquerNoms, niveauEffectif, type NiveauIA, type QualiteTache } from "./ia/tarification";

/**
 * Moteur de langage de Nexus — Claude (Anthropic) en priorité, DeepSeek en
 * repli.
 *
 * Nexus tournait sur DeepSeek seul. La lecture des documents manuscrits
 * (ocr-vision.ts) utilisant déjà Claude, l'assistant est aligné sur le même
 * fournisseur : une seule clé à gérer, un modèle nettement plus fiable en
 * français juridique et comptable. Sans ANTHROPIC_API_KEY, DEEPSEEK_API_KEY
 * reste utilisée ; sans aucune des deux, chaque route répond qu'elle n'est
 * pas configurée — jamais une réponse inventée.
 *
 * Choix du modèle : ANTHROPIC_MODEL (défaut claude-opus-5) — les données
 * confiées sont celles d'un cabinet d'expertise comptable, la qualité prime
 * sur le coût.
 */

export type FournisseurLLM = "anthropic" | "deepseek";

const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MODELE_ANTHROPIC = process.env.ANTHROPIC_MODEL || "claude-opus-5";

export function fournisseurLLM(): FournisseurLLM | null {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.DEEPSEEK_API_KEY) return "deepseek";
  return null;
}

export function isLLMConfigured() {
  return fournisseurLLM() !== null;
}

/** Libellé du fournisseur actif, pour les écrans de paramétrage. */
export function descriptionLLM(): { provider: FournisseurLLM | null; model: string | null; configured: boolean } {
  const provider = fournisseurLLM();
  return {
    provider,
    model: provider === "anthropic" ? MODELE_ANTHROPIC : provider === "deepseek" ? MODELE_DEEPSEEK : null,
    configured: provider !== null,
  };
}

/** Message renvoyé par les routes quand aucun moteur n'est configuré. */
export const MESSAGE_LLM_NON_CONFIGURE =
  "L'assistant IA n'est pas connecté à un moteur (ANTHROPIC_API_KEY ou DEEPSEEK_API_KEY manquante).";

/**
 * Construit un résumé factuel et à jour du cabinet (issu de Prisma) à injecter
 * dans le prompt système, pour que Nexus IA réponde sur des données réelles
 * plutôt que d'inventer des chiffres.
 */
export async function buildCabinetContext() {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [clientCount, overdueInvoices, upcomingDeclarations, activeMissions] = await Promise.all([
    prisma.client.count(),
    prisma.invoice.findMany({
      where: { status: "OVERDUE" },
      include: { client: { select: { companyName: true } } },
      take: 10,
    }),
    prisma.taxDeclaration.findMany({
      where: { status: "PENDING", dueDate: { lte: in7Days } },
      include: { client: { select: { companyName: true } } },
      take: 10,
    }),
    prisma.mission.findMany({
      where: { status: "IN_PROGRESS" },
      include: { client: { select: { companyName: true } } },
      take: 10,
    }),
  ]);

  const lines = [
    `[Source: compteur Clients] Nombre total de clients au cabinet : ${clientCount}.`,
    overdueInvoices.length > 0
      ? `Factures impayées en retard : ${overdueInvoices.map(i => `[Source: facture ${i.invoiceNumber}, dossier ${i.id}] ${i.client.companyName || "client"}, échéance ${new Date(i.dueDate).toLocaleDateString("fr-FR")}, ${i.total.toLocaleString("fr-FR")} FCFA`).join("; ")}.`
      : "[Source: liste des factures de statut OVERDUE] Aucune facture en retard.",
    upcomingDeclarations.length > 0
      ? `Déclarations fiscales dues sous 7 jours : ${upcomingDeclarations.map(d => `[Source: déclaration ${d.type}, dossier ${d.id}] ${d.client.companyName || "client"}, échéance ${new Date(d.dueDate).toLocaleDateString("fr-FR")}`).join("; ")}.`
      : "[Source: liste des déclarations PENDING dues sous 7 jours] Aucune déclaration fiscale urgente.",
    activeMissions.length > 0
      ? `Missions en cours : ${activeMissions.map(m => `[Source: mission ${m.id}] ${m.title} (${m.client.companyName || "client"})`).join("; ")}.`
      : "[Source: liste des missions IN_PROGRESS] Aucune mission en cours.",
  ];

  return lines.join("\n");
}

// ── Appel bas niveau, indépendant du contexte cabinet ───────────────────────

export interface OptionsCompletion {
  /** Nombre maximal de jetons en sortie (défaut 1024). */
  maxTokens?: number;
  /** Demande une réponse JSON stricte (objet), sans texte autour. */
  json?: boolean;
  /** Nom de la fonction, pour le relevé de consommation (ex. « revue-analytique »). */
  fonction?: string;
  /**
   * « standard » : la tâche part toujours sur le modèle économique.
   * « elevee » (défaut) : elle suit le niveau choisi par le cabinet.
   */
  qualite?: QualiteTache;
  /** Noms de tiers à masquer avant tout envoi à DeepSeek (hébergé hors du cadre du cabinet). */
  masquer?: string[];
  /** Cabinet à facturer hors requête (tâche planifiée) : sinon lu dans les en-têtes de la requête. */
  contexte?: { cabinetId: string | null; userId: string | null };
  /** Ajoute au prompt système les règles permanentes du cabinet (agents, collègue IA). */
  reglesCabinet?: boolean;
}

let clientAnthropic: Anthropic | null = null;

type Reponse = { texte: string; modele: string; entree: number; sortie: number };

/**
 * Envoie un prompt système + un message utilisateur au fournisseur actif et
 * renvoie le texte de la réponse. Le modèle dépend du niveau d'IA du cabinet ;
 * chaque appel est compté en crédits IA. Lève une erreur si aucun fournisseur
 * n'est configuré — l'appelant doit tester isLLMConfigured() avant.
 */
export async function completer(systeme: string, utilisateur: string, options: OptionsCompletion = {}): Promise<string> {
  const fournisseur = fournisseurLLM();
  const maxTokens = options.maxTokens ?? 1024;
  const json = !!options.json;
  const ctx = options.contexte ?? await contexteIA();
  await verifierCredits(ctx.cabinetId);
  const niveau: NiveauIA = niveauEffectif(options.qualite ?? "elevee", await niveauDuCabinet(ctx.cabinetId));
  const fonction = options.fonction ?? "assistant";
  if (options.reglesCabinet) systeme = avecConsignes(systeme, await consignesDuCabinet(ctx.cabinetId));

  const viaDeepSeek = async () => {
    if (!(await secoursAutorise(ctx.cabinetId))) throw new Error(MESSAGE_SECOURS_REFUSE);
    const m = masquerNoms(`${systeme}\u0000${utilisateur}`, options.masquer ?? []);
    const [sys, util] = m.texte.split("\u0000");
    const r = await appelDeepSeek(sys, util, maxTokens, json);
    await enregistrerConsommation({ fonction, fournisseur: "deepseek", modele: r.modele, niveau, jetonsEntree: r.entree, jetonsSortie: r.sortie }, ctx);
    return m.restaurer(r.texte);
  };

  if (fournisseur === "anthropic") {
    try {
      const r = await appelAnthropic(MODELES_ANTHROPIC[niveau], systeme, utilisateur, maxTokens, json);
      await enregistrerConsommation({ fonction, fournisseur: "anthropic", modele: r.modele, niveau, jetonsEntree: r.entree, jetonsSortie: r.sortie }, ctx);
      return r.texte;
    } catch (e) {
      // Compte Anthropic sans crédits ou clé refusée : on bascule sur DeepSeek
      // quand il est configuré, plutôt que de laisser l'écran en panne.
      if (process.env.DEEPSEEK_API_KEY && anthropicIndisponible(e)) {
        console.warn("IA : Anthropic indisponible, repli sur DeepSeek —", e instanceof Error ? e.message.slice(0, 120) : "");
        return viaDeepSeek();
      }
      throw e;
    }
  }
  if (fournisseur === "deepseek") return viaDeepSeek();
  throw new Error("Aucun moteur IA configuré (ANTHROPIC_API_KEY ou DEEPSEEK_API_KEY)");
}

/** Erreurs pour lesquelles un autre fournisseur a une chance de répondre. */
export function anthropicIndisponible(e: unknown): boolean {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.RateLimitError) return true;
  if (e instanceof Anthropic.NotFoundError) return true; // modèle non ouvert sur ce compte
  if (e instanceof Anthropic.APIError) return /credit balance|billing|overloaded/i.test(e.message) || e.status === 529 || (e.status ?? 0) >= 500;
  return false;
}

async function appelAnthropic(modele: string, systeme: string, utilisateur: string, maxTokens: number, json: boolean): Promise<Reponse> {
  clientAnthropic ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const consigneJson = json ? "\n\nRéponds UNIQUEMENT avec un objet JSON valide, sans texte ni balise autour." : "";
  const reponse = await clientAnthropic.messages.create({
    model: modele,
    max_tokens: maxTokens,
    system: systeme + consigneJson,
    messages: [{ role: "user", content: utilisateur }],
  });
  const texte = reponse.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  return {
    texte: json ? extraireJson(texte) : texte,
    modele: reponse.model,
    entree: reponse.usage.input_tokens + (reponse.usage.cache_read_input_tokens ?? 0) + (reponse.usage.cache_creation_input_tokens ?? 0),
    sortie: reponse.usage.output_tokens,
  };
}

/**
 * DeepSeek (API compatible OpenAI). Le nom « deepseek-chat » a été retiré le
 * 24/07/2026 : le modèle courant est « deepseek-flash » (DEEPSEEK_MODEL).
 */
async function appelDeepSeek(systeme: string, utilisateur: string, maxTokens: number, json: boolean): Promise<Reponse> {
  const res = await fetch(DEEPSEEK_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
    body: JSON.stringify({
      model: MODELE_DEEPSEEK,
      max_tokens: Math.min(maxTokens, 8000),
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: json ? `${systeme}\n\nRéponds UNIQUEMENT avec un objet JSON valide.` : systeme },
        { role: "user", content: utilisateur },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur DeepSeek (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  const texte = String(data.choices?.[0]?.message?.content ?? "").trim();
  return {
    texte: json ? extraireJson(texte) : texte,
    modele: String(data.model ?? MODELE_DEEPSEEK),
    entree: Number(data.usage?.prompt_tokens ?? 0),
    sortie: Number(data.usage?.completion_tokens ?? 0),
  };
}

/** Appel direct à DeepSeek, compté comme les autres. */
export async function completerDeepSeek(systeme: string, utilisateur: string, maxTokens: number, json: boolean, fonction = "assistant"): Promise<string> {
  const r = await appelDeepSeek(systeme, utilisateur, maxTokens, json);
  await enregistrerConsommation({ fonction, fournisseur: "deepseek", modele: r.modele, niveau: "economique", jetonsEntree: r.entree, jetonsSortie: r.sortie });
  return r.texte;
}

/** Isole l'objet JSON d'une réponse qui pourrait l'entourer de texte ou de ```json. */
export function extraireJson(texte: string): string {
  const sansBalises = texte.replace(/```(?:json)?/gi, "").trim();
  const debut = sansBalises.indexOf("{");
  const fin = sansBalises.lastIndexOf("}");
  return debut >= 0 && fin > debut ? sansBalises.slice(debut, fin + 1) : sansBalises;
}

/**
 * Interroge Nexus avec le contexte réel du cabinet. Lève une erreur si aucun
 * fournisseur n'est configuré — l'appelant doit gérer ce cas (voir
 * isLLMConfigured) plutôt que d'inventer une réponse.
 */
export async function askNexus(userMessage: string, systemPreamble: string) {
  if (!isLLMConfigured()) {
    throw new Error("Aucun moteur IA configuré (ANTHROPIC_API_KEY ou DEEPSEEK_API_KEY)");
  }

  const context = await buildCabinetContext();

  return completer(
    `${systemPreamble}\n\nRègles de restitution : les lignes entre crochets [Source: ...] sont les seules données réelles du cabinet fournies à cette réponse. Cite la source correspondante près de chaque constat chiffré ou factuel sur le cabinet. N'affirme pas qu'une pièce ou un dossier a été consulté s'il n'apparaît pas dans ces données. Dis clairement quand un élément manque. Sépare les constats vérifiables des suggestions dès que tu proposes une action; présente toute suggestion comme telle, jamais comme un fait ou une conclusion professionnelle validée.\n\nContexte réel du cabinet (ne complète ni n'invente les valeurs absentes) :\n${context}`,
    userMessage
  );
}

export type SourceWeb = { url: string; titre: string; date: string | null };
export const MESSAGE_RECHERCHE_INDISPONIBLE = "La recherche sur internet n'est disponible qu'avec Claude (Anthropic) : le moteur IA configuré ne la propose pas.";

/**
 * Recherche sur internet par l'outil web_search de l'API Anthropic (Claude seulement, jamais de repli sur un autre
 * fournisseur). À réserver aux questions publiques et anonymisées (prix, fournisseurs, données de marché) : rien du
 * dossier client ne doit figurer dans la question. Renvoie le texte de la réponse et les sources consultées.
 * L'organisation doit avoir autorisé la recherche web dans la Console Anthropic.
 */
export async function rechercherSurInternet(systeme: string, question: string, options: { maxRecherches?: number; maxTokens?: number; fonction?: string; pays?: string } = {}): Promise<{ texte: string; sources: SourceWeb[]; recherches: number }> {
  if (fournisseurLLM() !== "anthropic") throw new Error(MESSAGE_RECHERCHE_INDISPONIBLE);
  const ctx = await contexteIA();
  await verifierCredits(ctx.cabinetId);
  const niveau: NiveauIA = niveauEffectif("elevee", await niveauDuCabinet(ctx.cabinetId));
  clientAnthropic ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const outil: Anthropic.WebSearchTool20250305 = { type: "web_search_20250305", name: "web_search", max_uses: Math.min(8, options.maxRecherches ?? 5) };
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
  const blocs: Anthropic.ContentBlock[] = [];
  let entree = 0, sortie = 0, recherches = 0, modele: string = MODELES_ANTHROPIC[niveau];
  // Une recherche longue peut s'interrompre (« pause_turn ») : on relance la suite, deux fois au plus.
  for (let tour = 0; tour < 3; tour++) {
    const r = await clientAnthropic.messages.create({ model: MODELES_ANTHROPIC[niveau], max_tokens: options.maxTokens ?? 3000, system: systeme, tools: [outil], messages });
    modele = r.model;
    entree += r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0);
    sortie += r.usage.output_tokens;
    recherches += r.usage.server_tool_use?.web_search_requests ?? 0;
    blocs.push(...r.content);
    if (r.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: r.content });
  }
  await enregistrerConsommation({ fonction: options.fonction ?? "recherche-web", fournisseur: "anthropic", modele, niveau, jetonsEntree: entree, jetonsSortie: sortie }, ctx);
  const sources = new Map<string, SourceWeb>();
  for (const b of blocs) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const x of b.content) if (x.type === "web_search_result" && !sources.has(x.url)) sources.set(x.url, { url: x.url, titre: x.title, date: x.page_age ?? null });
  }
  // Les sources réellement citées dans la réponse passent en tête.
  const citees = new Set<string>();
  for (const b of blocs) if (b.type === "text") for (const c of b.citations ?? []) if (c.type === "web_search_result_location") citees.add(c.url);
  const texte = blocs.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("").trim();
  const liste = [...sources.values()].sort((a, b) => Number(citees.has(b.url)) - Number(citees.has(a.url)));
  return { texte, sources: liste.slice(0, 15), recherches };
}
