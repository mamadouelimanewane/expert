import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { consolider } from "@/lib/compta/notes";

export const maxDuration = 60;

// Consolidation légère : balance cumulée de plusieurs dossiers d'un groupe, comptes réciproques éliminés.
const schema = z.object({ clientIds: z.array(zId).min(2).max(20), exercice: z.number().int(), prefixes: z.array(z.string().regex(/^\d{1,6}$/)).max(10).default(["18"]) });

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const clients = await prisma.client.findMany({ where: { id: { in: p.data.clientIds } }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (clients.length !== p.data.clientIds.length) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const dossiers = [];
  for (const c of clients) {
    const [agregats, tiersAgr, tiers] = await Promise.all([
      prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId: c.id, exercice: p.data.exercice, validee: true, tiersId: null }, _sum: { debit: true, credit: true } }),
      prisma.ligneEcriture.groupBy({ by: ["compte", "tiersId"], where: { clientId: c.id, exercice: p.data.exercice, validee: true, tiersId: { not: null } }, _sum: { debit: true, credit: true } }),
      prisma.tiersComptable.findMany({ where: { clientId: c.id }, select: { id: true, nom: true } }),
    ]);
    dossiers.push({ nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(), lignes: [
      ...agregats.map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 })),
      ...tiersAgr.map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0, tiersNom: tiers.find((t) => t.id === g.tiersId)?.nom ?? null })),
    ] });
  }
  return NextResponse.json({ dossiers: dossiers.map((d) => d.nom), ...consolider(dossiers, p.data.prefixes) });
}
