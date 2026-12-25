import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { balanceAgeeParTiers, COLLECTIF_PAR_TYPE, prochainCodeTiers, type TypeTiers } from "@/lib/compta/tiers";
import { chargerParametres } from "@/lib/compta/serveur";

// Comptes de tiers d'un dossier, avec solde et balance âgée (lignes validées non lettrées).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const tiers = await prisma.tiersComptable.findMany({ where: { clientId }, orderBy: [{ type: "asc" }, { nom: "asc" }], take: 5000 });
  if (u.searchParams.get("liste") === "1") return NextResponse.json({ tiers });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, tiersId: { not: null }, lettrage: null }, select: { tiersId: true, debit: true, credit: true, date: true, echeance: true, lettrage: true }, take: 200000 });
  const ages = balanceAgeeParTiers(lignes, new Map(tiers.map((t) => [t.id, t.delaiPaiementJours])), new Date());
  const sansTiers = await prisma.ligneEcriture.count({ where: { clientId, validee: true, tiersId: null, compte: { startsWith: "40" } } }) + await prisma.ligneEcriture.count({ where: { clientId, validee: true, tiersId: null, compte: { startsWith: "41" } } });
  return NextResponse.json({ tiers: tiers.map((t) => ({ ...t, balance: ages.get(t.id) ?? null })), lignesSansTiers: sansTiers });
}

const schema = z.object({ clientId: zId, type: z.enum(["CLIENT", "FOURNISSEUR", "SALARIE", "AUTRE"]), nom: z.string().trim().min(1).max(120), compteCollectif: z.string().regex(/^4[0-7]\d{1,10}$/).optional(), telephone: z.string().trim().max(30).optional(), email: z.string().trim().email().optional().or(z.literal("")), ninea: z.string().trim().max(30).optional(), delaiPaiementJours: z.number().int().min(0).max(365).optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const d = p.data;
  if (!(await prisma.client.findFirst({ where: { id: d.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const codes = (await prisma.tiersComptable.findMany({ where: { clientId: d.clientId }, select: { code: true } })).map((t) => t.code);
  const { comptes } = await chargerParametres(d.clientId);
  const collectif = { CLIENT: comptes.clients, FOURNISSEUR: comptes.fournisseurs, SALARIE: comptes.personnel, AUTRE: COLLECTIF_PAR_TYPE.AUTRE }[d.type as TypeTiers];
  const t = await prisma.tiersComptable.create({ data: { cabinetId: session.cabinetId, clientId: d.clientId, type: d.type, code: prochainCodeTiers(d.type as TypeTiers, codes), nom: d.nom, compteCollectif: d.compteCollectif ?? collectif, telephone: d.telephone || null, email: d.email || null, ninea: d.ninea || null, delaiPaiementJours: d.delaiPaiementJours ?? 30 } });
  return NextResponse.json({ tiers: t }, { status: 201 });
}
