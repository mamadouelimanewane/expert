import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { bornesExercice } from "@/lib/compta/serveur";
import { packMensuel, type Agregat } from "@/lib/conseil/daf";
import { erreurZod } from "@/lib/cac/serveur";
import { clientDuCabinet, listeClients, nomClient, OBJECT_ID } from "@/lib/financement/serveur";

// Pack de reporting mensuel : réel cumulé à fin de mois, budget, N-1, écarts, indicateurs, commentaires des écarts.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url).searchParams;
  const clientId = u.get("clientId") ?? "";
  if (!clientId) return NextResponse.json({ clients: await listeClients(session.cabinetId) });
  if (!OBJECT_ID.test(clientId)) return NextResponse.json({ error: "Client invalide." }, { status: 400 });
  const client = await clientDuCabinet(session.cabinetId, clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const exercice = Number(u.get("exercice")) || new Date().getUTCFullYear();
  const b = await bornesExercice(clientId, exercice);
  const mois = Math.min(b.mois.length, Math.max(1, Number(u.get("mois")) || 1));
  const periode = b.mois[mois - 1];
  const debutMois = new Date(`${periode}-01T00:00:00Z`);
  const fin = new Date(Date.UTC(debutMois.getUTCFullYear(), debutMois.getUTCMonth() + 1, 1));
  const pb = await bornesExercice(clientId, exercice - 1);
  const finN1 = new Date(Date.UTC(fin.getUTCFullYear() - 1, fin.getUTCMonth(), 1));
  const agr = async (where: object): Promise<Agregat[]> => (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { cabinetId: session.cabinetId, clientId, validee: true, ...where }, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const [cumulN, cumulN1, moisCourant, bilan, budgets, pack] = await Promise.all([
    agr({ exercice, date: { gte: b.debut, lt: fin } }), agr({ exercice: exercice - 1, date: { gte: pb.debut, lt: finN1 } }), agr({ exercice, date: { gte: debutMois, lt: fin } }), agr({ date: { lt: fin } }),
    prisma.budgetComptable.findMany({ where: { cabinetId: session.cabinetId, clientId, exercice, sectionId: null }, select: { compte: true, mensuel: true } }),
    prisma.packReporting.findFirst({ where: { cabinetId: session.cabinetId, clientId, exercice, mois } }),
  ]);
  const joursEcoules = Math.max(1, Math.round((fin.getTime() - b.debut.getTime()) / 86_400_000));
  return NextResponse.json({
    client: nomClient(client), exercice, mois, periode, moisDisponibles: b.mois, sansEcritures: cumulN.length === 0, sansBudget: budgets.length === 0,
    ...packMensuel({ cumulN, cumulN1, moisCourant, bilan, budgets, mois, joursEcoules }),
    commentaires: pack?.commentaires ?? {}, statut: pack?.statut ?? "BROUILLON", publieLe: pack?.publieLe ?? null,
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), exercice: z.number().int().min(1990).max(2100), mois: z.number().int().min(1).max(24), commentaires: z.record(z.string(), z.string().max(3000)), statut: z.enum(["BROUILLON", "PUBLIE"]) });

// PUT : commentaires des écarts et statut du pack (« publié » : remis au dirigeant).
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const { clientId, exercice, mois, commentaires, statut } = p.data;
  if (!(await clientDuCabinet(session.cabinetId, clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const ex = await prisma.packReporting.findFirst({ where: { cabinetId: session.cabinetId, clientId, exercice, mois }, select: { id: true, publieLe: true } });
  const data = { commentaires, statut, publieLe: statut === "PUBLIE" ? ex?.publieLe ?? new Date() : null };
  if (ex) await prisma.packReporting.updateMany({ where: { id: ex.id, cabinetId: session.cabinetId }, data });
  else await prisma.packReporting.create({ data: { ...data, cabinetId: session.cabinetId, clientId, exercice, mois } });
  return NextResponse.json({ ok: true });
}
