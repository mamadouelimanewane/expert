import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { completer } from "@/lib/llm";
import { chercherAide } from "@/lib/agents/aide";
import { ecranUnivers } from "@/lib/navigation/univers";

export const maxDuration = 30;

// POST { question } → écrans et parcours correspondants, et une courte réponse rédigée (si l'IA est disponible).
// L'aide sur l'application est ouverte à tous les collaborateurs, quelle que soit l'offre.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const b = await req.json().catch(() => ({})) as { question?: string };
  const question = String(b.question ?? "").trim().slice(0, 400);
  if (question.length < 3) return NextResponse.json({ error: "Posez votre question en quelques mots." }, { status: 400 });
  const trouve = chercherAide(question);
  let reponse: string | null = null;
  let avertissement: string | null = null;
  if (trouve.ecrans.length || trouve.parcours.length) {
    try {
      reponse = (await completer(
        `Tu es l'assistant d'aide de Cabinet 360, logiciel des cabinets d'expertise comptable. Réponds en texte simple, sans mise en forme Markdown, en 2 à 4 phrases à la question du collaborateur en t'appuyant UNIQUEMENT sur les écrans et parcours fournis : nomme l'écran à ouvrir (son libellé exact) et l'ordre des étapes. N'invente aucun écran, aucun menu et aucune fonction. Si rien ne répond vraiment à la question, dis-le simplement.`,
        JSON.stringify({ question, ecrans: trouve.ecrans.map((e) => ({ libelle: e.label, description: e.desc, univers: e.univers })), parcours: trouve.parcours.map((p) => ({ titre: p.titre, etapes: p.etapes.map((e) => ({ etape: e.titre, ecran: ecranUnivers(e.href)?.label ?? e.titre, aide: e.aide })) })) }),
        { maxTokens: 1500, fonction: "agent-aide", qualite: "standard", contexte: { cabinetId: session.cabinetId, userId: session.id } },
      )).trim().replace(/\*\*/g, "");
    } catch (e) { reponse = null; avertissement = `Réponse rédigée indisponible : ${e instanceof Error ? e.message.slice(0, 160) : "IA indisponible"}`; }
  }
  return NextResponse.json({ question, reponse, avertissement, ...trouve });
}
