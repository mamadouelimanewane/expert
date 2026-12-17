import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { cacObligatoire, indicateursBalance, normaliserForme, opportuniteMandat } from "@/lib/cac/regles";

// Détecteur de mandats : quelles sociétés du portefeuille doivent nommer un
// commissaire aux comptes, d'après leur forme et leur dernière balance ; et
// lesquelles le cabinet ne peut pas certifier parce qu'il en tient la compta.
// POST : renseigner forme juridique, effectif, CAC déjà nommé.

export const maxDuration = 60;

type ClientLigne = { id: string; companyName: string | null; firstName: string | null; lastName: string | null; type: string; formeJuridique: string | null; effectifDeclare: number | null; cacExterne: string | null; _count: { employees: number } };

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clients = (await prisma.client.findMany({
    where: { isActive: true, type: { not: "PARTICULIER" } },
    select: { id: true, companyName: true, firstName: true, lastName: true, type: true, formeJuridique: true, effectifDeclare: true, cacExterne: true, _count: { select: { employees: true } } },
    take: 1000,
  })) as ClientLigne[];
  const ids = clients.map((c) => c.id);
  const [balances, missionsCompta, mandats] = await Promise.all([
    prisma.balanceImportee.findMany({ where: { clientId: { in: ids } }, orderBy: { periode: "desc" }, select: { clientId: true, periode: true, lignes: true } }),
    prisma.mission.findMany({ where: { clientId: { in: ids }, type: { in: ["TENUE_COMPTABLE"] }, status: { notIn: ["COMPLETED", "CANCELLED"] } }, select: { clientId: true } }),
    prisma.mandatCac.findMany({ where: { clientId: { in: ids }, statut: "ACTIF" }, select: { clientId: true } }),
  ]);
  const derniere = new Map<string, { periode: string; lignes: unknown }>();
  for (const b of balances as { clientId: string; periode: string; lignes: unknown }[]) if (!derniere.has(b.clientId)) derniere.set(b.clientId, b);
  const compta = new Set((missionsCompta as { clientId: string }[]).map((m) => m.clientId));
  const cac = new Set((mandats as { clientId: string }[]).map((m) => m.clientId));

  const lignes = clients.map((c) => {
    const bal = derniere.get(c.id);
    const ind = bal && Array.isArray(bal.lignes) ? indicateursBalance(bal.lignes as { numero: string; debit: number; credit: number }[]) : null;
    const effectif = c.effectifDeclare ?? (c._count.employees || null);
    const forme = normaliserForme(c.formeJuridique);
    const obligation = cacObligatoire(forme, { totalBilan: ind?.totalBilan ?? null, chiffreAffaires: ind?.chiffreAffaires ?? null, effectif });
    const opp = opportuniteMandat(obligation, { aDejaUnCac: !!c.cacExterne, cabinetTientLaCompta: compta.has(c.id), cabinetEstDejaCac: cac.has(c.id) });
    return {
      clientId: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(), forme: c.formeJuridique, effectif,
      cacExterne: c.cacExterne, periodeBalance: bal?.periode ?? null, indicateurs: ind, obligation, opportunite: opp,
    };
  });
  const ordre = { A_PROPOSER: 0, INCOMPATIBLE: 1, NON_CONCERNE: 3, POURVU: 2, EN_PORTEFEUILLE: 4 } as const;
  lignes.sort((a, b) => ordre[a.opportunite.statut] - ordre[b.opportunite.statut] || (b.indicateurs?.chiffreAffaires ?? 0) - (a.indicateurs?.chiffreAffaires ?? 0));
  return NextResponse.json({ lignes });
}

export async function POST(request: Request) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof b?.clientId === "string" && /^[a-f0-9]{24}$/i.test(b.clientId) ? b.clientId : "";
  const client = id ? await prisma.client.findUnique({ where: { id }, select: { id: true } }) : null;
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const data: Record<string, unknown> = {};
  if ("formeJuridique" in b!) data.formeJuridique = normaliserForme(typeof b!.formeJuridique === "string" ? b!.formeJuridique : null);
  if ("effectifDeclare" in b!) data.effectifDeclare = typeof b!.effectifDeclare === "number" && b!.effectifDeclare >= 0 ? Math.round(b!.effectifDeclare) : null;
  if ("cacExterne" in b!) data.cacExterne = typeof b!.cacExterne === "string" && b!.cacExterne.trim() ? b!.cacExterne.trim().slice(0, 200) : null;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  await prisma.client.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}
