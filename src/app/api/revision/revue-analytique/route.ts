import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { comparerBalances, lignesBalance } from "@/lib/revision/revue-analytique";
import { RedactionSchema, redigerRevue } from "@/lib/revision/redaction-revue";

export const maxDuration = 120;

// GET ?clientId= : balances disponibles et revues déjà faites.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !isObjectId(clientId) || !session.cabinetId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const [balances, revues] = await Promise.all([
    prismaSystem.balanceImportee.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { periode: "desc" }, select: { id: true, periode: true, nbLignes: true, equilibree: true } }),
    prismaSystem.revueAnalytique.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return NextResponse.json({ balances, revues, iaDisponible: isLLMConfigured() });
}

// POST { clientId, periodeN, periodeN1, rediger } : calcule (gratuit) puis rédige (IA) si demandé.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { clientId?: string; periodeN?: string; periodeN1?: string; rediger?: boolean } | null;
  if (!b?.clientId || !isObjectId(b.clientId) || !session.cabinetId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  if (!b.periodeN || !b.periodeN1 || b.periodeN === b.periodeN1) return NextResponse.json({ error: "Choisissez deux balances différentes (N et N-1)." }, { status: 400 });
  const cabinetId = session.cabinetId;

  const client = await prismaSystem.client.findFirst({ where: { id: b.clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true, sector: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [bn, bn1] = await Promise.all([
    prismaSystem.balanceImportee.findFirst({ where: { cabinetId, clientId: b.clientId, periode: b.periodeN } }),
    prismaSystem.balanceImportee.findFirst({ where: { cabinetId, clientId: b.clientId, periode: b.periodeN1 } }),
  ]);
  if (!bn || !bn1) return NextResponse.json({ error: "Balance introuvable pour l'une des deux périodes." }, { status: 404 });

  const resultat = comparerBalances(lignesBalance(bn.lignes), lignesBalance(bn1.lignes));
  let redaction = null;
  let modele: string | null = null;
  if (b.rediger) {
    if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });
    try {
      const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ");
      redaction = await redigerRevue({ client: nom, activite: client.sector ?? null, periodeN: b.periodeN, periodeN1: b.periodeN1, resultat });
      modele = "ia";
    } catch (e) {
      const message = e instanceof Error ? e.message : "IA indisponible";
      return NextResponse.json({ error: message.slice(0, 300), chiffres: resultat }, { status: /Crédits IA/.test(message) ? 402 : 502 });
    }
  }

  const revue = await prismaSystem.revueAnalytique.create({
    data: {
      cabinetId, clientId: b.clientId, exercice: b.periodeN, comparatif: b.periodeN1,
      chiffres: resultat as object, redaction: redaction ?? undefined, modele, statut: "BROUILLON", creeParId: session.id,
    },
  });
  return NextResponse.json({ revue }, { status: 201 });
}

// PATCH { id, redaction?, statut? } : le collaborateur corrige le texte et marque la revue relue.
export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { id?: string; redaction?: unknown; statut?: string } | null;
  if (!b?.id || !isObjectId(b.id) || !session.cabinetId) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const data: Record<string, unknown> = {};
  if (b.redaction !== undefined) {
    const lu = RedactionSchema.safeParse(b.redaction);
    if (!lu.success) return NextResponse.json({ error: "Texte de revue invalide." }, { status: 400 });
    data.redaction = lu.data;
  }
  if (b.statut) {
    if (!["BROUILLON", "RELUE"].includes(b.statut)) return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
    data.statut = b.statut;
  }
  const r = await prismaSystem.revueAnalytique.updateMany({ where: { id: b.id, cabinetId: session.cabinetId }, data });
  if (r.count !== 1) return NextResponse.json({ error: "Revue introuvable." }, { status: 404 });
  return NextResponse.json({ revue: await prismaSystem.revueAnalytique.findUnique({ where: { id: b.id } }) });
}
