import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerGouvernance, estTypeEntite, syntheseRecommandations, TYPES_ENTITE, regimeComptable } from "@/lib/public/gouvernance";
import { execution } from "@/lib/public/budget";

// Tableau de bord des entités publiques suivies par le cabinet.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const exercice = Number(new URL(req.url).searchParams.get("exercice")) || new Date().getFullYear();
  const clients = (await prisma.client.findMany({ where: { secteurPublic: { not: null } }, select: { id: true, companyName: true, firstName: true, lastName: true, secteurPublic: true, tutelle: true }, take: 500 }))
    .filter((c) => estTypeEntite(c.secteurPublic));
  const ids = clients.map((c) => c.id);
  const [fiches, reunions, recos, lignes, ops] = await Promise.all([
    prisma.gouvernancePublique.findMany({ where: { clientId: { in: ids } } }),
    prisma.reunionGouvernance.findMany({ where: { clientId: { in: ids } }, select: { clientId: true, organe: true, date: true, pvSigne: true } }),
    prisma.recommandationControle.findMany({ where: { clientId: { in: ids } }, select: { clientId: true, source: true, statut: true, echeance: true } }),
    prisma.ligneBudgetPublic.findMany({ where: { clientId: { in: ids }, exercice } }),
    prisma.operationBudgetPublic.findMany({ where: { clientId: { in: ids }, exercice } }),
  ]);
  const entites = clients.map((c) => {
    const type = c.secteurPublic as keyof typeof TYPES_ENTITE;
    const g = evaluerGouvernance(fiches.find((f) => f.clientId === c.id) ?? null, type, reunions.filter((r) => r.clientId === c.id), exercice);
    const s = syntheseRecommandations(recos.filter((r) => r.clientId === c.id));
    const lc = lignes.filter((l) => l.clientId === c.id);
    const ex = lc.length ? execution(lc, ops.filter((o) => o.clientId === c.id)) : null;
    return {
      id: c.id, nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client", type, libelleType: TYPES_ENTITE[type].libelle, regime: regimeComptable(type), tutelle: c.tutelle,
      scoreGouvernance: g.score, alertes: g.alertes.length, recosOuvertes: s.ouvertes, recosEnRetard: s.enRetard,
      tauxEngagement: ex && ex.depenses.ouverts ? Math.round((ex.depenses.engage / ex.depenses.ouverts) * 1000) / 10 : null,
      tauxRecouvrement: ex && ex.recettes.ordonnance ? Math.round((ex.recettes.paye / ex.recettes.ordonnance) * 1000) / 10 : null,
    };
  });
  return NextResponse.json({ exercice, entites });
}
