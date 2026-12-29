import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { FREQUENCES, type Frequence } from "@/lib/propositions/regles";
import { schemaForfait } from "@/lib/secretariat/schemas";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";
import { listeClients } from "@/lib/financement/serveur";

// Forfaits d'honoraires : les abonnements de facturation récurrente du cabinet (créés à la main ici, ou depuis
// une proposition acceptée). Le passage quotidien en tire des factures en brouillon, jamais envoyées seules.

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [forfaits, clients] = await Promise.all([
    prisma.facturationRecurrente.findMany({ where: { cabinetId: session.cabinetId }, orderBy: [{ actif: "desc" }, { prochaineDate: "asc" }], take: 1000 }),
    listeClients(session.cabinetId),
  ]);
  const noms = await nomsClients(session.cabinetId, forfaits.map((f) => f.clientId));
  const maintenant = new Date();
  const annuel = forfaits.filter((f) => f.actif).reduce((s, f) => s + f.montantHT * (FREQUENCES[f.frequence as Frequence]?.parAn ?? 0), 0);
  return NextResponse.json({
    clients, annuelHT: Math.round(annuel),
    forfaits: forfaits.map((f) => ({ ...f, client: noms.get(f.clientId) ?? "Client", du: f.actif && f.prochaineDate <= maintenant, origine: f.proposalId ? "PROPOSITION" : "MANUEL" })),
  });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schemaForfait.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: p.data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const debut = new Date(`${p.data.prochaineDate}T00:00:00Z`);
  const f = await prisma.facturationRecurrente.create({ data: { ...p.data, prochaineDate: debut, dateAnniversaire: p.data.revalorisationPct ? new Date(Date.UTC(debut.getUTCFullYear() + 1, debut.getUTCMonth(), debut.getUTCDate())) : null, cabinetId: session.cabinetId } });
  return NextResponse.json({ forfait: f }, { status: 201 });
}
