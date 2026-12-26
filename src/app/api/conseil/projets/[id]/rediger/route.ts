import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { calculerBusinessPlan } from "@/lib/conseil/business-plan";
import { lireHypotheses, SECTIONS_BP } from "@/lib/conseil/business-plan-schema";
import { promptRedaction } from "@/lib/conseil/business-plan-redaction";

type Params = { params: Promise<{ id: string }> };

// POST { section } : proposition de texte pour une section du business plan. L'agent propose, l'expert décide :
// le texte est renvoyé pour relecture, rien n'est enregistré ici. Aucune recherche sur internet.
export async function POST(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = z.object({ section: z.string().max(40) }).safeParse(await req.json().catch(() => null));
  const section = SECTIONS_BP.find((s) => s.cle === p.data?.section);
  if (!section) return NextResponse.json({ error: "Section inconnue." }, { status: 400 });
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE, notConfigured: true }, { status: 503 });
  const projet = await prisma.projetConseil.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const h = lireHypotheses(projet.hypotheses, projet.pays);
  const { systeme, utilisateur } = promptRedaction(section, { nom: projet.nom, secteur: projet.secteur, pays: projet.pays, description: projet.description, redaction: (projet.redaction ?? {}) as Record<string, string> }, h, calculerBusinessPlan(h));
  try {
    const texte = await completer(systeme, utilisateur, { maxTokens: 1500, fonction: "business-plan" });
    return NextResponse.json({ texte: texte.trim() });
  } catch (e) {
    console.error("[business-plan rédaction]", e);
    return NextResponse.json({ error: "La proposition de texte a échoué. Réessayez plus tard." }, { status: 502 });
  }
}
