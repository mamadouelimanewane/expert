import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { recoCreation, SOURCES_CONSEIL } from "@/lib/conseil/recommandations-schema";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";
import { listeClients, OBJECT_ID } from "@/lib/financement/serveur";

// Plan d'actions du conseil et de l'audit interne : recommandations suivies dans le temps, partageables sur le portail.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url).searchParams;
  const clientId = u.get("clientId");
  if (clientId && !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "Client invalide." }, { status: 400 });
  const sources = (u.get("source") ?? "").split(",").filter((s) => (SOURCES_CONSEIL as readonly string[]).includes(s));
  const [recos, clients] = await Promise.all([
    prisma.recommandationControle.findMany({ where: { cabinetId: session.cabinetId, source: { in: sources.length ? sources : [...SOURCES_CONSEIL] }, ...(clientId ? { clientId } : {}) }, orderBy: [{ statut: "asc" }, { echeance: "asc" }], take: 2000 }),
    listeClients(session.cabinetId),
  ]);
  const noms = await nomsClients(session.cabinetId, recos.map((r) => r.clientId));
  const maintenant = new Date();
  return NextResponse.json({ clients, recommandations: recos.map((r) => ({ ...r, client: noms.get(r.clientId) ?? "Client", enRetard: Boolean(r.echeance && r.echeance < maintenant && ["OUVERTE", "EN_COURS"].includes(r.statut)) })) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const body = await req.json().catch(() => null);
  const liste = Array.isArray(body) ? body : [body];
  if (liste.length > 100) return NextResponse.json({ error: "100 recommandations au plus par envoi." }, { status: 400 });
  const creees: string[] = [];
  for (const x of liste) {
    const p = recoCreation.safeParse(x);
    if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
    if (!(await prisma.client.findFirst({ where: { id: p.data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    const r = await prisma.recommandationControle.create({ data: { ...p.data, exercice: p.data.exercice ?? new Date().getUTCFullYear(), dateEmission: new Date(), echeance: p.data.echeance ? new Date(`${p.data.echeance}T00:00:00Z`) : null, cabinetId: session.cabinetId } });
    creees.push(r.id);
  }
  return NextResponse.json({ creees }, { status: 201 });
}
