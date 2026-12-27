import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// Journal d'activité du cabinet (administrateur) : filtres et export CSV.
const cellule = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString().replace("T", " ").slice(0, 19) : String(v);
  const sur = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
};

export async function GET(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const where: Prisma.AuditLogWhereInput = { cabinetId: session.cabinetId };
  const utilisateur = u.searchParams.get("utilisateur");
  if (utilisateur && /^[a-f0-9]{24}$/i.test(utilisateur)) where.userId = utilisateur;
  const q = u.searchParams.get("q")?.trim().slice(0, 80);
  if (q) where.OR = [{ action: { contains: q, mode: "insensitive" } }, { entity: { contains: q, mode: "insensitive" } }, { details: { contains: q, mode: "insensitive" } }];
  const du = u.searchParams.get("du"), au = u.searchParams.get("au");
  if (du || au) where.createdAt = { ...(du ? { gte: new Date(`${du}T00:00:00Z`) } : {}), ...(au ? { lte: new Date(`${au}T23:59:59Z`) } : {}) };
  const csv = u.searchParams.get("format") === "csv";
  const page = Math.max(0, Number(u.searchParams.get("page") ?? 0) || 0);
  const [lignes, total, users] = await Promise.all([
    prismaSystem.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: csv ? 0 : page * 100, take: csv ? 20_000 : 100, select: { id: true, action: true, entity: true, entityId: true, details: true, userId: true, ipAddress: true, createdAt: true } }),
    csv ? Promise.resolve(0) : prismaSystem.auditLog.count({ where }),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, firstName: true, lastName: true } }),
  ]);
  const nom = new Map(users.map((x) => [x.id, `${x.firstName} ${x.lastName}`]));
  if (csv) {
    const contenu = "\uFEFF" + [["Date (UTC)", "Utilisateur", "Action", "Objet", "Identifiant", "Détail", "Adresse IP"], ...lignes.map((l) => [l.createdAt, l.userId ? nom.get(l.userId) ?? l.userId : "système", l.action, l.entity, l.entityId, l.details, l.ipAddress])].map((r) => r.map(cellule).join(";")).join("\r\n");
    return new Response(contenu, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="journal-activite-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ lignes: lignes.map((l) => ({ ...l, auteur: l.userId ? nom.get(l.userId) ?? "—" : "système" })), total, page, utilisateurs: users.map((x) => ({ id: x.id, nom: `${x.firstName} ${x.lastName}` })) });
}
