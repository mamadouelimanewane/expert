import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { completer } from "@/lib/llm";
import { CreditsIAEpuises } from "@/lib/ia/compteur";
import { contexteCabinet, contexteDossier } from "@/lib/ia/contexte-dossier";

export const maxDuration = 60;

const SYSTEME = `Tu es le collègue IA d'un cabinet d'expertise comptable d'Afrique de l'Ouest (SYSCOHADA révisé, fiscalité sénégalaise par défaut).
Tu réponds en français, de façon concrète et brève, comme un chef de mission expérimenté.
Tu t'appuies UNIQUEMENT sur le contexte JSON fourni pour tout ce qui concerne le cabinet et ses dossiers : n'invente aucun chiffre, aucune échéance, aucun fait. Si l'information manque, dis-le et indique où la trouver dans l'application.
Pour les questions de doctrine (OHADA, CGI), réponds avec prudence et invite à vérifier les textes en vigueur.
Termine, quand c'est utile, par 1 à 3 actions concrètes.`;

const MODES: Record<string, string> = {
  question: "",
  rdv: "Prépare le rendez-vous avec ce client : points chiffrés marquants, sujets à aborder, questions à poser, documents à réclamer, opportunités de mission. Format : titres courts et puces.",
  priorites: "Quelles sont mes priorités aujourd'hui et cette semaine ? Classe par urgence, en citant les dossiers.",
  email: "Rédige un message court et courtois au client qui fait le point sur ce qui est attendu de lui et les prochaines échéances.",
};

// POST { question, clientId?, mode?: "question" | "rdv" | "priorites" | "email", historique?: {role, texte}[] }
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { question?: string; clientId?: string; mode?: string; historique?: { role: string; texte: string }[] } | null;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const mode = b?.mode && b.mode in MODES ? b.mode : "question";
  const question = (b?.question ?? "").trim().slice(0, 4000) || MODES[mode];
  if (!question) return NextResponse.json({ error: "Posez une question." }, { status: 400 });

  let contexte: unknown;
  let masquer: string[] = [];
  if (b?.clientId && isObjectId(b.clientId)) {
    const c = await contexteDossier(session.cabinetId, b.clientId);
    if (!c) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    contexte = c; masquer = [c.nomClient];
  } else {
    contexte = await contexteCabinet(session.cabinetId);
  }
  const historique = (b?.historique ?? []).slice(-6).map((h) => `${h.role === "assistant" ? "Collègue IA" : "Collaborateur"} : ${String(h.texte).slice(0, 1500)}`).join("\n");
  try {
    const reponse = await completer(SYSTEME, `Contexte (JSON) :\n${JSON.stringify(contexte)}\n\n${historique ? `Échange précédent :\n${historique}\n\n` : ""}Demande : ${question}`, { maxTokens: 1500, reglesCabinet: true, fonction: `collegue-${mode}`, qualite: mode === "rdv" ? "elevee" : "standard", masquer });
    return NextResponse.json({ reponse: reponse.trim() });
  } catch (e) {
    if (e instanceof CreditsIAEpuises) return NextResponse.json({ error: e.message }, { status: 402 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "IA indisponible." }, { status: 503 });
  }
}
