import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";

// Exercices d'un dossier qui ne suivent pas l'année civile (décalé, premier exercice court ou long).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  return NextResponse.json({ exercices: await prisma.exerciceComptable.findMany({ where: { clientId }, orderBy: { debut: "asc" } }) });
}

const schema = z.object({ clientId: zId, debut: z.string().regex(/^\d{4}-\d{2}-01$/), fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Début au 1er d'un mois (AAAA-MM-01) et fin au format AAAA-MM-JJ." }, { status: 400 });
  const debut = new Date(`${p.data.debut}T00:00:00Z`), fin = new Date(`${p.data.fin}T00:00:00Z`);
  const finDeMois = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() + 1, 0));
  if (fin.getTime() !== finDeMois.getTime()) return NextResponse.json({ error: "L'exercice se termine le dernier jour d'un mois." }, { status: 400 });
  const mois = (fin.getUTCFullYear() - debut.getUTCFullYear()) * 12 + fin.getUTCMonth() - debut.getUTCMonth() + 1;
  if (mois < 1 || mois > 24) return NextResponse.json({ error: "Durée de 1 à 24 mois (12 mois en règle générale ; un premier exercice peut être plus court ou plus long)." }, { status: 400 });
  const { clientId } = p.data;
  if (await prisma.exerciceComptable.findFirst({ where: { clientId, debut: { lte: fin }, fin: { gte: debut } } })) return NextResponse.json({ error: "Cet exercice chevauche un exercice déjà défini." }, { status: 409 });
  const code = fin.getUTCFullYear();
  if (await prisma.exerciceComptable.findFirst({ where: { clientId, code } })) return NextResponse.json({ error: `Un exercice ${code} existe déjà.` }, { status: 409 });
  const ecrites = await prisma.ecritureComptable.count({ where: { clientId, date: { gte: debut, lte: fin }, exercice: { not: code } } });
  if (ecrites) return NextResponse.json({ error: `${ecrites} écriture(s) de cette période sont rattachées à un autre exercice : définissez l'exercice avant de saisir.` }, { status: 409 });
  const ex = await prisma.exerciceComptable.create({ data: { cabinetId: session.cabinetId, clientId, code, debut, fin } });
  return NextResponse.json({ exercice: ex, mois }, { status: 201 });
}
