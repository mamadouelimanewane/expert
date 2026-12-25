import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { commentaireAnalyse, ratios, soldesIntermediaires } from "@/lib/compta/analyse";
import { chargerParametres } from "@/lib/compta/serveur";

// Analyse financière de l'exercice (écritures validées) : soldes intermédiaires, ratios, comparaison N-1 et budget.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const agr = async (ex: number) => (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, exercice: ex, validee: true }, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const [n, p, params, budgets] = await Promise.all([agr(exercice), agr(exercice - 1), chargerParametres(clientId), prisma.budgetComptable.findMany({ where: { clientId, exercice, sectionId: null } })]);
  if (!n.length) return NextResponse.json({ error: "Aucune écriture validée sur l'exercice." }, { status: 404 });
  const an = { sig: soldesIntermediaires(n), ratios: ratios(n, params.tauxTVA) };
  const precedent = p.length ? { sig: soldesIntermediaires(p), ratios: ratios(p, params.tauxTVA) } : null;
  const somme = (prefixe: string) => Math.round(budgets.filter((b) => b.compte.startsWith(prefixe)).reduce((s, b) => s + b.mensuel.reduce((a, x) => a + x, 0), 0));
  const budget = budgets.length ? { produits: somme("7"), charges: somme("6"), resultat: somme("7") - somme("6") } : null;
  return NextResponse.json({ exercice, ...an, precedent, budget, commentaire: commentaireAnalyse(an, precedent) });
}
