import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { lireListeTheorique } from "@/lib/inventaire/rapprochement";

// Campagnes d'inventaire physique (immobilisations ou stocks).

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const campagnes = await prisma.campagneInventaire.findMany({ orderBy: { dateInventaire: "desc" }, take: 300 });
  const ids = campagnes.map((c: { id: string }) => c.id);
  const [clients, comptes] = await Promise.all([
    campagnes.length ? prisma.client.findMany({ where: { id: { in: [...new Set(campagnes.map((c: { clientId: string }) => c.clientId))] } }, select: { id: true, companyName: true, firstName: true, lastName: true } }) : [],
    ids.length ? prisma.comptageInventaire.groupBy({ by: ["campagneId"], where: { campagneId: { in: ids } }, _count: { _all: true } }) : [],
  ]);
  const nom = new Map<string, string>(clients.map((c: { id: string; companyName: string | null; firstName: string | null; lastName: string | null }) => [c.id, c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim()]));
  const nb = new Map<string, number>(comptes.map((c: { campagneId: string; _count: { _all: number } }) => [c.campagneId, c._count._all]));
  return NextResponse.json({ campagnes: campagnes.map((c: { id: string; clientId: string; theorique: unknown }) => ({ ...c, theorique: undefined, nbArticlesTheoriques: Array.isArray(c.theorique) ? c.theorique.length : null, client: nom.get(c.clientId) ?? "—", comptages: nb.get(c.id) ?? 0 })) });
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const clientId = typeof b?.clientId === "string" && /^[a-f0-9]{24}$/i.test(b.clientId) ? b.clientId : "";
  if (!clientId || !(await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const type = b!.type === "STOCKS" ? "STOCKS" : "IMMOBILISATIONS";
  const titre = typeof b!.titre === "string" && b!.titre.trim() ? b!.titre.trim().slice(0, 200) : `Inventaire ${type === "STOCKS" ? "des stocks" : "des immobilisations"}`;
  const date = typeof b!.dateInventaire === "string" && !Number.isNaN(Date.parse(b!.dateInventaire)) ? new Date(b!.dateInventaire) : new Date();
  const sites = (Array.isArray(b!.sites) ? b!.sites : typeof b!.sites === "string" ? b!.sites.split(/[,;\n]/) : []).map((s) => String(s).trim()).filter(Boolean).slice(0, 50);
  let theorique = null;
  if (type === "STOCKS") {
    const lu = lireListeTheorique(typeof b!.listeTheorique === "string" ? b!.listeTheorique : "");
    if (!lu.articles.length) return NextResponse.json({ error: "Collez la liste théorique des stocks : code ; libellé ; quantité ; coût unitaire." }, { status: 400 });
    theorique = lu.articles.slice(0, 20_000);
  }
  const c = await prisma.campagneInventaire.create({
    data: { clientId, type, titre, dateInventaire: date, sites, doubleComptage: b!.doubleComptage === true, statut: "COMPTAGE", theorique: theorique ?? undefined, createdById: session.id },
    select: { id: true },
  });
  return NextResponse.json({ id: c.id }, { status: 201 });
}
