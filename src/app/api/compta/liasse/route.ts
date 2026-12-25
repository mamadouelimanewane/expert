import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { intituleCompte } from "@/lib/compta/plan";
import { mapperBalanceVersLiasse } from "@/lib/ohada/mapping-balance-liasse";

// Brouillon des tableaux de la liasse (bilan actif, passif, compte de résultat) pré-rempli depuis la balance du journal.
// Document de travail : ce n'est pas le dépôt officiel, dont le format dépend de l'administration fiscale.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const agr = async (ex: number) => (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, exercice: ex, validee: true }, _sum: { debit: true, credit: true } })).map((g) => {
    const v = (g._sum.debit ?? 0) - (g._sum.credit ?? 0);
    return { compte: g.compte, intitule: intituleCompte(g.compte), soldeDebiteur: Math.max(0, v), soldeCrediteur: Math.max(0, -v) };
  });
  const [n, n1, brouillons] = await Promise.all([agr(exercice), agr(exercice - 1), prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } })]);
  if (!n.length) return NextResponse.json({ error: "Aucune écriture validée sur l'exercice." }, { status: 404 });
  return NextResponse.json({ exercice, brouillons, liasse: mapperBalanceVersLiasse(n), liasseN1: n1.length ? mapperBalanceVersLiasse(n1) : null, avertissement: "Brouillon de travail établi depuis la balance : à contrôler et à reporter dans les formulaires officiels." });
}
