import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { PARCOURS, corriger, leconParId, parcoursParId } from "@/lib/academie/contenu";
import { bilan } from "@/lib/academie/progression";

// Académie : progression de la personne connectée, leçons terminées, quiz
// corrigés côté serveur (les bonnes réponses ne partent jamais au navigateur
// avant la correction).

async function etat(userId: string) {
  const [prog, quiz] = await Promise.all([
    prisma.progressionAcademie.findMany({ where: { userId }, select: { leconId: true } }),
    prisma.resultatQuizAcademie.findMany({ where: { userId }, select: { parcoursId: true, score: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const meilleursScores: Record<string, number> = {};
  for (const q of quiz) meilleursScores[q.parcoursId] = Math.max(meilleursScores[q.parcoursId] ?? 0, q.score);
  const certifieLe = (() => {
    // Date du quiz qui a validé le dernier parcours.
    const valides = new Map<string, Date>();
    for (const q of quiz) if (q.score >= 80 && !valides.has(q.parcoursId)) valides.set(q.parcoursId, q.createdAt);
    return valides.size === PARCOURS.length ? new Date(Math.max(...[...valides.values()].map((d) => d.getTime()))) : null;
  })();
  return { leconsTerminees: prog.map((p) => p.leconId), meilleursScores, certifieLe };
}

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const e = await etat(session.id);
  return NextResponse.json({ ...e, bilan: bilan(e), nom: session.name });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as { action?: string; leconId?: string; parcoursId?: string; reponses?: unknown } | null;
  if (b?.action === "terminer" || b?.action === "rouvrir") {
    const l = leconParId(String(b.leconId ?? ""));
    if (!l) return NextResponse.json({ error: "Leçon inconnue." }, { status: 400 });
    if (b.action === "terminer") {
      await prisma.progressionAcademie.upsert({
        where: { userId_leconId: { userId: session.id, leconId: l.lecon.id } },
        create: { cabinetId: session.cabinetId, userId: session.id, leconId: l.lecon.id, parcoursId: l.parcours.id },
        update: { termineAt: new Date() },
      });
    } else {
      await prisma.progressionAcademie.deleteMany({ where: { userId: session.id, leconId: l.lecon.id } });
    }
    const e = await etat(session.id);
    return NextResponse.json({ ...e, bilan: bilan(e) });
  }
  if (b?.action === "quiz") {
    const p = parcoursParId(String(b.parcoursId ?? ""));
    if (!p) return NextResponse.json({ error: "Parcours inconnu." }, { status: 400 });
    const reponses = Array.isArray(b.reponses) ? b.reponses.map((x) => (Number.isInteger(x) ? Number(x) : -1)) : [];
    if (reponses.length !== p.quiz.length) return NextResponse.json({ error: "Répondez à toutes les questions." }, { status: 400 });
    const c = corriger(p, reponses);
    await prisma.resultatQuizAcademie.create({ data: { cabinetId: session.cabinetId, userId: session.id, parcoursId: p.id, score: c.score, reussi: c.reussi, reponses } });
    const e = await etat(session.id);
    return NextResponse.json({ ...c, bilan: bilan(e), certifieLe: e.certifieLe });
  }
  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
