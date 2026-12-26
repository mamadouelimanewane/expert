import { prisma } from "@/lib/prisma";
import { CYCLES_CI, evaluerCycle, type Reponse } from "./controle-interne";

/** Réponses et évaluation de tous les cycles d'un dossier pour un exercice. */
export async function evaluationControleInterne(clientId: string, exercice: number) {
  const q = await prisma.questionnaireControleInterne.findMany({ where: { clientId, exercice } });
  const reponses = new Map(q.map((x) => [x.cycle, (x.reponses as Record<string, Reponse>) ?? {}]));
  return { reponses, evaluations: CYCLES_CI.map((c) => evaluerCycle(c, reponses.get(c.code) ?? {})) };
}
