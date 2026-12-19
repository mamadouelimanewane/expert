import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refusSiArrete } from "@/lib/public/arrete";
import { controleEtape, appliquerEtape, creditsOuverts, type Operation } from "@/lib/public/budget";

const schema = z.object({ ligneId: z.string().min(1), tiers: z.string().trim().min(1).max(200), objet: z.string().trim().min(1).max(300), montant: z.number().positive(), piece: z.string().trim().max(100).nullable().optional() });

// Nouvelle opération : une dépense commence par l'engagement, une recette par l'émission du titre.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const ligne = await prisma.ligneBudgetPublic.findFirst({ where: { id: p.data.ligneId } });
  if (!ligne) return NextResponse.json({ error: "Ligne budgétaire introuvable." }, { status: 404 });
  const arrete = await refusSiArrete(ligne.clientId, ligne.exercice);
  if (arrete) return arrete;
  const autres = await prisma.operationBudgetPublic.findMany({ where: { ligneId: ligne.id }, select: { engage: true } });
  const disponible = creditsOuverts(ligne) - autres.reduce((t, o) => t + o.engage, 0);
  const base: Operation = { ligneId: ligne.id, nature: ligne.nature, engage: 0, liquide: 0, ordonnance: 0, paye: 0, visaComptable: false };
  const etape = ligne.nature === "RECETTE" ? "ORDONNANCER" : "ENGAGER";
  const err = controleEtape(base, etape, p.data.montant, disponible);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const dernier = await prisma.operationBudgetPublic.findFirst({ where: { clientId: ligne.clientId, exercice: ligne.exercice, nature: ligne.nature }, orderBy: { numero: "desc" }, select: { numero: true } });
  const op = await prisma.operationBudgetPublic.create({ data: { cabinetId: session.cabinetId, clientId: ligne.clientId, exercice: ligne.exercice, ligneId: ligne.id, nature: ligne.nature, numero: (dernier?.numero ?? 0) + 1, tiers: p.data.tiers, objet: p.data.objet, piece: p.data.piece ?? null, ...appliquerEtape(base, etape, p.data.montant) } });
  return NextResponse.json({ operation: op }, { status: 201 });
}
