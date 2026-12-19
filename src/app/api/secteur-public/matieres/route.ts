import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ficheStock, controleMouvement } from "@/lib/public/matieres";

// Comptabilité des matières : articles, fiches de stock valorisées, mouvements.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const [articles, mouvements] = await Promise.all([
    prisma.articleMatiere.findMany({ where: { clientId }, orderBy: { code: "asc" } }),
    prisma.mouvementMatiere.findMany({ where: { clientId }, orderBy: { date: "asc" }, take: 5000 }),
  ]);
  const fiches = articles.map((a) => ({ ...a, ...ficheStock(mouvements.filter((m) => m.articleId === a.id)) }));
  return NextResponse.json({ articles: fiches, valeurTotale: Math.round(fiches.reduce((t, f) => t + f.valeur, 0)) });
}

const article = z.object({ type: z.literal("article"), clientId: z.string().min(1), code: z.string().trim().min(1).max(30), designation: z.string().trim().min(1).max(200), categorie: z.enum(["CONSOMMABLE", "DURABLE"]).default("CONSOMMABLE"), unite: z.string().trim().max(30).default("unité") });
const mouvement = z.object({ type: z.literal("mouvement"), articleId: z.string().min(1), date: z.string().min(8), sens: z.enum(["ENTREE", "SORTIE"]), quantite: z.number().positive(), valeurUnitaire: z.number().nonnegative().default(0), piece: z.string().trim().max(100).nullable().optional(), affectation: z.string().trim().max(200).nullable().optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.discriminatedUnion("type", [article, mouvement]).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (p.data.type === "article") {
    const { type: _t, ...d } = p.data;
    const client = await prisma.client.findFirst({ where: { id: d.clientId }, select: { id: true } });
    if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    if (await prisma.articleMatiere.findFirst({ where: { clientId: d.clientId, code: d.code }, select: { id: true } })) return NextResponse.json({ error: "Ce code article existe déjà." }, { status: 409 });
    return NextResponse.json({ article: await prisma.articleMatiere.create({ data: { ...d, cabinetId: session.cabinetId } }) }, { status: 201 });
  }
  const { type: _t, ...d } = p.data;
  const art = await prisma.articleMatiere.findFirst({ where: { id: d.articleId } });
  if (!art) return NextResponse.json({ error: "Article introuvable." }, { status: 404 });
  const existants = await prisma.mouvementMatiere.findMany({ where: { articleId: art.id } });
  const nouveau = { ...d, date: new Date(d.date) };
  const err = controleMouvement(existants, nouveau);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json({ mouvement: await prisma.mouvementMatiere.create({ data: { ...nouveau, clientId: art.clientId, cabinetId: session.cabinetId } }) }, { status: 201 });
}
