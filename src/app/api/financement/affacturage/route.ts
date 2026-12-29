import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { CRITERES_DEFAUT, SOURCES_AFFACTURAGE } from "@/lib/financement/affacturage";
import { creancesDuDossier, detaillerContrat } from "@/lib/financement/affacturage-serveur";
import { clientDuCabinet, listeClients } from "@/lib/financement/serveur";

// GET : factures cessibles du dossier et contrats d'affacturage (avec écritures proposées).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const clients = await listeClients(session.cabinetId);
  if (!clientId) return NextResponse.json({ clients, sources: SOURCES_AFFACTURAGE, criteres: CRITERES_DEFAUT });
  const client = await clientDuCabinet(session.cabinetId, clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const num = (k: string, d: number) => { const v = Number(u.searchParams.get(k)); return Number.isFinite(v) && u.searchParams.get(k) !== null ? v : d; };
  const criteres = { retardMaxJours: num("retardMax", CRITERES_DEFAUT.retardMaxJours), montantMin: num("montantMin", CRITERES_DEFAUT.montantMin), concentrationMaxPct: num("concentration", CRITERES_DEFAUT.concentrationMaxPct) };
  const [analyse, contrats] = await Promise.all([
    creancesDuDossier(clientId, criteres),
    prisma.contratAffacturage.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { createdAt: "desc" } }),
  ]);
  // Taxe sur la commission non appliquée par défaut : TOB ou TVA selon l'établissement, d'après sa facture.
  return NextResponse.json({
    clients, sources: SOURCES_AFFACTURAGE, criteres, analyse,
    contrats: contrats.map((c) => ({ ...c, detail: detaillerContrat(c, 0) })),
  });
}

const contrat = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/i),
  affactureur: z.string().trim().min(1).max(160),
  reference: z.string().trim().max(80).optional(),
  dateContrat: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  recours: z.enum(["AVEC_RECOURS", "SANS_RECOURS"]).default("AVEC_RECOURS"),
  plafond: z.number().finite().min(0).max(1e13).default(0),
  tauxAvance: z.number().finite().min(0).max(100).default(80),
  commissionPct: z.number().finite().min(0).max(20).default(0),
  tauxFinancement: z.number().finite().min(0).max(50).default(0),
  retenuePct: z.number().finite().min(0).max(50).default(0),
});

// POST : nouveau contrat d'affacturage.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = contrat.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const { dateContrat, ...d } = p.data;
  if (!(await clientDuCabinet(session.cabinetId, d.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const c = await prisma.contratAffacturage.create({ data: { ...d, cabinetId: session.cabinetId, dateContrat: dateContrat ? new Date(`${dateContrat}T00:00:00Z`) : null, cessions: [], creeParId: session.id } });
  return NextResponse.json({ contrat: c }, { status: 201 });
}
