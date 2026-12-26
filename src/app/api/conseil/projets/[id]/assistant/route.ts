import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE, MESSAGE_RECHERCHE_INDISPONIBLE, rechercherSurInternet, fournisseurLLM } from "@/lib/llm";
import { calculerBusinessPlan } from "@/lib/conseil/business-plan";
import { lireHypotheses } from "@/lib/conseil/business-plan-schema";
import { contientTermeInterdit, lireRecherche, lireRelecture, lireSuggestions, promptHypotheses, promptRelecture, resumeProjet, SYSTEME_RECHERCHE, termesInterdits } from "@/lib/conseil/business-plan-assistant";

type Params = { params: Promise<{ id: string }> };
type Analyses = { relecture?: { le: string; contenu: unknown }; recherches?: unknown[] };

async function charger(id: string, cabinetId: string | null | undefined) {
  const projet = await prisma.projetConseil.findFirst({ where: { id, cabinetId } });
  if (!projet) return null;
  const client = projet.clientId ? await prisma.client.findFirst({ where: { id: projet.clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true } }) : null;
  return { projet, client };
}

// GET : derniers travaux de l'assistant (relecture, recherches) et disponibilité de la recherche sur internet.
export async function GET(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const projet = await prisma.projetConseil.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { analyses: true } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  return NextResponse.json({ analyses: projet.analyses ?? {}, ia: isLLMConfigured(), rechercheWeb: fournisseurLLM() === "anthropic" });
}

const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("hypotheses"), description: z.string().trim().min(20, "Décrivez le projet en quelques phrases (20 caractères au moins).").max(4000) }),
  z.object({ action: z.literal("relecture") }),
  z.object({ action: z.literal("recherche"), question: z.string().trim().min(15, "Question trop courte.").max(800), confirmation: z.literal(true, { message: "Confirmez que la question ne contient aucune information confidentielle." }) }),
]);

// POST : l'assistant propose, le cabinet décide. Les hypothèses proposées ne sont pas enregistrées ici ; la relecture et
// les recherches sont gardées dans le projet pour la traçabilité.
export async function POST(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Demande invalide." }, { status: 400 });
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE, notConfigured: true }, { status: 503 });
  const c = await charger(id, session.cabinetId);
  if (!c) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const { projet } = c;
  const h = lireHypotheses(projet.hypotheses, projet.pays);
  const analyses = (projet.analyses ?? {}) as Analyses;

  try {
    if (p.data.action === "hypotheses") {
      const { systeme, utilisateur } = promptHypotheses(p.data.description, { nom: projet.nom, secteur: projet.secteur, pays: projet.pays, anneeDebut: h.general.anneeDebut });
      const reponse = await completer(systeme, utilisateur, { json: true, maxTokens: 4000, fonction: "business-plan-hypotheses" });
      return NextResponse.json({ suggestions: lireSuggestions(reponse) });
    }
    if (p.data.action === "relecture") {
      const { systeme, utilisateur } = promptRelecture(resumeProjet(projet, h, calculerBusinessPlan(h)), (projet.redaction ?? {}) as Record<string, string>);
      const contenu = lireRelecture(await completer(systeme, utilisateur, { json: true, maxTokens: 4000, fonction: "business-plan-relecture" }));
      const relecture = { le: new Date().toISOString(), contenu };
      await prisma.projetConseil.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { analyses: { ...analyses, relecture } as unknown as Prisma.InputJsonValue } });
      return NextResponse.json({ relecture });
    }
    // Recherche sur internet : la question part telle que le cabinet l'a validée, après contrôle des noms du dossier.
    const nomClient = c.client ? c.client.companyName || [c.client.firstName, c.client.lastName].filter(Boolean).join(" ") : null;
    const interdit = contientTermeInterdit(p.data.question, termesInterdits([nomClient, c.client?.lastName, (projet.porteur as { nom?: string } | null)?.nom]));
    if (interdit) return NextResponse.json({ error: `La question contient « ${interdit} », qui identifie le client ou le porteur : retirez-le avant de lancer la recherche.` }, { status: 400 });
    if (fournisseurLLM() !== "anthropic") return NextResponse.json({ error: MESSAGE_RECHERCHE_INDISPONIBLE }, { status: 503 });
    const r = await rechercherSurInternet(SYSTEME_RECHERCHE, p.data.question, { maxRecherches: 5, fonction: "business-plan-recherche" });
    const { texte, valeurs } = lireRecherche(r.texte);
    const recherche = { id: randomUUID(), le: new Date().toISOString(), question: p.data.question, texte, sources: r.sources, valeurs, recherches: r.recherches };
    await prisma.projetConseil.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { analyses: { ...analyses, recherches: [recherche, ...(analyses.recherches ?? [])].slice(0, 30) } as unknown as Prisma.InputJsonValue } });
    return NextResponse.json({ recherche });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    console.error("[business-plan assistant]", m.slice(0, 300));
    if (/web.?search/i.test(m) && /(disabled|not enabled|not allowed|permission)/i.test(m)) return NextResponse.json({ error: "La recherche web n'est pas autorisée sur le compte Anthropic : l'administrateur doit l'activer dans la Console Anthropic." }, { status: 503 });
    if (m.startsWith("Réponse de l'assistant illisible") || m === MESSAGE_RECHERCHE_INDISPONIBLE) return NextResponse.json({ error: m }, { status: 502 });
    return NextResponse.json({ error: "L'assistant n'a pas pu répondre. Réessayez dans un instant." }, { status: 502 });
  }
}
