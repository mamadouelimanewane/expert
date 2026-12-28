import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { completer } from "@/lib/llm";
import { CreditsIAEpuises } from "@/lib/ia/compteur";
import { SYSTEME_FISCAL, citationsUtilisees, fraicheur, messageUtilisateur, rechercher } from "@/lib/fiscalite/recherche-sourcee";

export const maxDuration = 60;

// POST { question } : recherche dans la base de textes du cabinet, puis
// réponse citée. Sans passage pertinent, aucune réponse n'est inventée.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as { question?: string } | null;
  const question = (b?.question ?? "").trim().slice(0, 2000);
  if (question.length < 5) return NextResponse.json({ error: "Posez une question." }, { status: 400 });
  const textes = await prisma.texteReference.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, titre: true, source: true, reference: true, contenu: true, url: true, version: true, verifieLe: true } });
  if (!textes.length) return NextResponse.json({ error: "La base documentaire est vide : ajoutez d'abord les textes (CGI, Actes uniformes, conventions…) que l'assistant doit citer." }, { status: 409 });
  const passages = rechercher(textes, question, 8);
  if (!passages.length) return NextResponse.json({ reponse: "Aucun passage de votre base documentaire ne traite cette question. Ajoutez le texte concerné, puis reposez-la.", sources: [] });
  try {
    const reponse = (await completer(SYSTEME_FISCAL, messageUtilisateur(question, passages), {
      maxTokens: 1200, fonction: "assistant-fiscal-source", qualite: "elevee", contexte: { cabinetId: session.cabinetId!, userId: session.id },
    })).trim();
    const utilisees = citationsUtilisees(reponse, passages.length);
    return NextResponse.json({
      reponse,
      sources: passages.map((p, i) => ({ numero: i + 1, titre: p.titre, source: p.source, reference: p.reference, url: p.url, version: p.version ?? null, fraicheur: fraicheur(p.verifieLe), extrait: p.extrait.slice(0, 1200), citee: utilisees.includes(i + 1) })),
    });
  } catch (e) {
    if (e instanceof CreditsIAEpuises) return NextResponse.json({ error: e.message }, { status: 402 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "IA indisponible." }, { status: 503 });
  }
}
