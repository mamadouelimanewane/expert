import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { executionFinancement, type RubriqueBudget } from "@/lib/compta/financements";

// Suivi par financement : chaque projet (convention de bailleur) a une section analytique d'axe FINANCEMENT au code du projet,
// créée au besoin ; les dépenses ventilées sur cette section alimentent l'exécution budgétaire.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const projets = await prisma.projetFinance.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } });
  if (!projets.length) return NextResponse.json({ projets: [] });
  const sections = await prisma.sectionAnalytique.findMany({ where: { clientId, axe: "FINANCEMENT" } });
  for (const p of projets) if (!sections.some((s) => s.code === p.code)) {
    const s = await prisma.sectionAnalytique.create({ data: { clientId, cabinetId: session.cabinetId, axe: "FINANCEMENT", code: p.code, libelle: `${p.intitule} (${p.bailleur})`.slice(0, 120) } }).catch(() => null);
    if (s) sections.push(s);
  }
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, OR: [{ compte: { startsWith: "6" } }, { compte: { startsWith: "2" } }] }, select: { compte: true, debit: true, credit: true, ventilation: true }, take: 200000 });
  return NextResponse.json({ projets: projets.map((p) => {
    const s = sections.find((x) => x.code === p.code);
    const budget = ((p.lignes as RubriqueBudget[] | null) ?? []).map((b) => ({ rubrique: String(b.rubrique ?? ""), libelle: String(b.libelle ?? b.rubrique ?? ""), montant: Number(b.montant) || 0 }));
    return { id: p.id, code: p.code, intitule: p.intitule, bailleur: p.bailleur, statut: p.statut, dateDebut: p.dateDebut, dateFin: p.dateFin, sectionId: s?.id ?? null, ...(s ? executionFinancement(lignes, s.id, budget, { debut: p.dateDebut, fin: p.dateFin }) : { rubriques: [], nonRattache: 0, realiseTotal: 0, budgetTotal: 0, tauxExecution: null, tempsEcoule: null }) };
  }) });
}
