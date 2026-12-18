import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { bilan } from "@/lib/academie/progression";

// Avancement de l'équipe dans l'Académie (associés et administrateurs).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (session.role !== "ADMIN" && session.role !== "EXPERT") return NextResponse.json({ error: "Réservé à l'associé ou à l'administrateur." }, { status: 403 });
  const [users, prog, quiz] = await Promise.all([
    prisma.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true }, select: { id: true, firstName: true, lastName: true, role: true } }),
    prisma.progressionAcademie.findMany({ where: { cabinetId: session.cabinetId }, select: { userId: true, leconId: true, termineAt: true } }),
    prisma.resultatQuizAcademie.findMany({ where: { cabinetId: session.cabinetId }, select: { userId: true, parcoursId: true, score: true, createdAt: true } }),
  ]);
  return NextResponse.json({
    equipe: users.map((u) => {
      const meilleursScores: Record<string, number> = {};
      for (const q of quiz) if (q.userId === u.id) meilleursScores[q.parcoursId] = Math.max(meilleursScores[q.parcoursId] ?? 0, q.score);
      const mes = prog.filter((p) => p.userId === u.id);
      const derniere = [...mes.map((p) => p.termineAt), ...quiz.filter((q) => q.userId === u.id).map((q) => q.createdAt)].sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
      return { id: u.id, nom: [u.firstName, u.lastName].filter(Boolean).join(" "), role: u.role, derniereActivite: derniere, bilan: bilan({ leconsTerminees: mes.map((p) => p.leconId), meilleursScores }) };
    }),
  });
}
