import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refusSiArrete } from "@/lib/public/arrete";
import { controleEtape, appliquerEtape, creditsOuverts, ETAPES_DEPENSE } from "@/lib/public/budget";

const schema = z.object({ etape: z.enum(ETAPES_DEPENSE), montant: z.number().nonnegative().default(0), motif: z.string().max(500).optional() });

// Étape suivante d'une opération. Le visa, le rejet et le paiement relèvent du comptable :
// réservés aux rôles ADMIN et EXPERT pour garder la séparation ordonnateur / comptable.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { etape, montant, motif } = p.data;
  if (["VISER", "REJETER", "PAYER"].includes(etape) && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Cette étape relève du comptable (rôle expert ou administrateur)." }, { status: 403 });
  const op = await prisma.operationBudgetPublic.findFirst({ where: { id } });
  if (!op) return NextResponse.json({ error: "Opération introuvable." }, { status: 404 });
  const arrete = await refusSiArrete(op.clientId, op.exercice);
  if (arrete) return arrete;
  let disponible = 0;
  if (etape === "ENGAGER") {
    const ligne = await prisma.ligneBudgetPublic.findFirst({ where: { id: op.ligneId } });
    if (!ligne) return NextResponse.json({ error: "Ligne introuvable." }, { status: 404 });
    const ops = await prisma.operationBudgetPublic.findMany({ where: { ligneId: ligne.id }, select: { engage: true } });
    disponible = creditsOuverts(ligne) - ops.reduce((t, o) => t + o.engage, 0);
  }
  const err = controleEtape(op, etape, montant, disponible, motif);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const maj = await prisma.operationBudgetPublic.update({ where: { id }, data: appliquerEtape(op, etape, montant, motif) });
  return NextResponse.json({ operation: maj });
}
