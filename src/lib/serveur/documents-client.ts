import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";
import { listeClients, OBJECT_ID } from "@/lib/financement/serveur";

// Routes génériques pour les documents de travail rattachés à un client du cabinet (contrôle interne, missions
// d'assurance, projets de bailleurs, diagnostics…) : liste, création, modification, suppression, toujours bornées
// au cabinet de la session et à un client de ce cabinet.

type Delegue = {
  findMany(a: unknown): Promise<Record<string, unknown>[]>;
  findFirst(a: unknown): Promise<Record<string, unknown> | null>;
  create(a: unknown): Promise<Record<string, unknown>>;
  updateMany(a: unknown): Promise<{ count: number }>;
  deleteMany(a: unknown): Promise<{ count: number }>;
};
type Config = {
  modele: string;
  creation: ZodType<Record<string, unknown>>;
  modification: ZodType<Record<string, unknown>>;
  /** Filtre supplémentaire de liste (ex. type), à partir des paramètres de l'URL. */
  filtre?: (u: URLSearchParams) => Record<string, unknown>;
  roles?: string[];
  rolesSuppression?: string[];
  /** Conversion des champs (dates…) avant écriture. */
  preparer?: (d: Record<string, unknown>) => Record<string, unknown>;
  avecCreateur?: boolean;
};
const delegue = (m: string) => (prisma as unknown as Record<string, Delegue>)[m];
const dates = (d: Record<string, unknown>) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && /(debut|fin|date|Debut|Fin)$/i.test(k) ? new Date(`${v}T00:00:00Z`) : v]));

export function routesCollection(c: Config) {
  async function GET(req: Request) {
    const { session, denied } = await requireStaff();
    if (denied) return denied;
    if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
    const u = new URL(req.url).searchParams;
    const clientId = u.get("clientId");
    if (clientId && !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "Client invalide." }, { status: 400 });
    const [elements, clients, cabinet] = await Promise.all([
      delegue(c.modele).findMany({ where: { cabinetId: session.cabinetId, ...(clientId ? { clientId } : {}), ...(c.filtre?.(u) ?? {}) }, orderBy: { updatedAt: "desc" }, take: 500 }),
      listeClients(session.cabinetId),
      prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }),
    ]);
    const noms = await nomsClients(session.cabinetId, elements.map((e) => String(e.clientId)));
    return NextResponse.json({ cabinet: cabinet?.raisonSociale || cabinet?.nom || "", clients, elements: elements.map((e) => ({ ...e, client: noms.get(String(e.clientId)) ?? "Client" })) });
  }
  async function POST(req: Request) {
    const { session, denied } = await requireStaff(c.roles);
    if (denied) return denied;
    if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
    const p = c.creation.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
    const clientId = String(p.data.clientId ?? "");
    if (!OBJECT_ID.test(clientId) || !(await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    const data = (c.preparer ?? ((x) => x))(dates(p.data));
    const e = await delegue(c.modele).create({ data: { ...data, cabinetId: session.cabinetId, ...(c.avecCreateur ? { creeParId: session.id } : {}) } });
    return NextResponse.json({ element: e }, { status: 201 });
  }
  return { GET, POST };
}

export function routesElement(c: Config) {
  type Ctx = { params: Promise<{ id: string }> };
  async function GET(_req: Request, { params }: Ctx) {
    const { session, denied } = await requireStaff();
    if (denied) return denied;
    const { id } = await params;
    if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const e = await delegue(c.modele).findFirst({ where: { id, cabinetId: session.cabinetId } });
    return e ? NextResponse.json({ element: e }) : NextResponse.json({ error: "Élément introuvable." }, { status: 404 });
  }
  async function PUT(req: Request, { params }: Ctx) {
    const { session, denied } = await requireStaff(c.roles);
    if (denied) return denied;
    const { id } = await params;
    if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const p = c.modification.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
    const { clientId: _ignore, ...reste } = p.data;
    const r = await delegue(c.modele).updateMany({ where: { id, cabinetId: session.cabinetId }, data: (c.preparer ?? ((x) => x))(dates(reste)) });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Élément introuvable." }, { status: 404 });
  }
  async function DELETE(_req: Request, { params }: Ctx) {
    const { session, denied } = await requireStaff(c.rolesSuppression ?? ["ADMIN", "EXPERT"]);
    if (denied) return denied;
    const { id } = await params;
    if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const r = await delegue(c.modele).deleteMany({ where: { id, cabinetId: session.cabinetId } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Élément introuvable." }, { status: 404 });
  }
  return { GET, PUT, DELETE };
}
