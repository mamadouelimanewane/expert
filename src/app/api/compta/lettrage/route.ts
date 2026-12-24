import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controlerLettrage, prochainLettrage } from "@/lib/compta/journal";

// Lettrage des lignes d'un compte (tiers) dont le solde est nul ; délettrage par code.
export async function POST(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: z.string().min(1), ligneIds: z.array(z.string().min(1)).min(2).max(500) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId: p.data.clientId, id: { in: p.data.ligneIds } } });
  if (lignes.length !== p.data.ligneIds.length) return NextResponse.json({ error: "Lignes introuvables." }, { status: 404 });
  const err = controlerLettrage(lignes);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const codes = (await prisma.ligneEcriture.findMany({ where: { clientId: p.data.clientId, compte: lignes[0].compte, lettrage: { not: null } }, select: { lettrage: true }, distinct: ["lettrage"] })).map((x) => x.lettrage!);
  const code = prochainLettrage(codes);
  await prisma.ligneEcriture.updateMany({ where: { id: { in: p.data.ligneIds } }, data: { lettrage: code, lettreeLe: new Date() } });
  return NextResponse.json({ code });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), compte = u.searchParams.get("compte"), code = u.searchParams.get("code");
  if (!clientId || !compte || !code) return NextResponse.json({ error: "clientId, compte et code requis." }, { status: 400 });
  const r = await prisma.ligneEcriture.updateMany({ where: { clientId, compte, lettrage: code }, data: { lettrage: null, lettreeLe: null } });
  return NextResponse.json({ delettrees: r.count });
}
