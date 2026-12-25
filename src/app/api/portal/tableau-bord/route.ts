import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { previsionTresorerie, type Flux } from "@/lib/compta/prevision";

// Tableau de bord du dirigeant, côté portail : chiffres de l'année d'après les écritures validées du journal,
// créances et dettes, échéances fiscales, prévision de trésorerie sur 13 semaines.
export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const cabinetId: string = owner.cabinetId, clientId: string = owner.id;
    const maintenant = new Date();
    const ex = await prismaSystem.exerciceComptable.findFirst({ where: { clientId, debut: { lte: maintenant }, fin: { gte: maintenant } }, select: { code: true } });
    const exercice = ex?.code ?? maintenant.getUTCFullYear();
    const agr = await prismaSystem.ligneEcriture.groupBy({ by: ["compte"], where: { cabinetId, clientId, exercice, validee: true }, _sum: { debit: true, credit: true } });
    if (!agr.length) return NextResponse.json({ disponible: false });
    const s = (re: RegExp) => agr.filter((g) => re.test(g.compte)).reduce((x, g) => x + (g._sum.debit ?? 0) - (g._sum.credit ?? 0), 0);
    const tresorerie = s(/^5[2-7]/);
    const ouvertes = await prismaSystem.ligneEcriture.findMany({ where: { cabinetId, clientId, validee: true, lettrage: null, tiersId: { not: null }, OR: [{ compte: { startsWith: "40" } }, { compte: { startsWith: "41" } }] }, select: { compte: true, debit: true, credit: true, date: true, echeance: true, libelle: true }, take: 20000 });
    const declarations = await prismaSystem.taxDeclaration.findMany({ where: { cabinetId, clientId, status: { in: ["DRAFT", "PENDING"] }, dueDate: { lte: new Date(maintenant.getTime() + 91 * 86_400_000) } }, select: { type: true, period: true, dueDate: true, amount: true } });
    const flux: Flux[] = [
      ...ouvertes.map((l) => ({ date: l.echeance ?? new Date(l.date.getTime() + 30 * 86_400_000), montant: l.debit - l.credit, libelle: l.libelle })),
      ...declarations.filter((d) => d.amount).map((d) => ({ date: d.dueDate, montant: -(d.amount ?? 0), libelle: `${d.type} ${d.period}` })),
    ];
    const prevision = previsionTresorerie(tresorerie, flux, maintenant);
    return NextResponse.json({
      disponible: true, exercice,
      chiffreAffaires: Math.round(-s(/^70[1-7]/)), resultat: Math.round(-s(/^[67]/)), tresorerie: Math.round(tresorerie),
      creancesClients: Math.round(ouvertes.filter((l) => l.compte.startsWith("41")).reduce((x, l) => x + l.debit - l.credit, 0)),
      dettesFournisseurs: Math.round(-ouvertes.filter((l) => l.compte.startsWith("40")).reduce((x, l) => x + l.debit - l.credit, 0)),
      echeances: declarations.map((d) => ({ libelle: `${d.type === "COTISATION_SOCIALE" ? "Cotisations sociales" : d.type} ${d.period}`, date: d.dueDate, montant: d.amount })),
      prevision,
    });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
