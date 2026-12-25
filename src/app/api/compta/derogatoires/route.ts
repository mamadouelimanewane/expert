import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { derogatoiresExercice, lignesDerogatoires } from "@/lib/compta/derogatoires";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Amortissements dérogatoires : plan fiscal par bien, écart de l'exercice, écriture de dotation ou de reprise.
const champs = { id: true, code: true, label: true, value: true, residualValue: true, usefulLifeYears: true, depreciationMethod: true, fiscalMethod: true, fiscalLifeYears: true, serviceDate: true, purchaseDate: true } as const;
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const biens = await prisma.fixedAsset.findMany({ where: { clientId, disposalDate: null }, select: champs, orderBy: { code: "asc" } });
  const fait = await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `DEROG:${exercice}` }, select: { statut: true } });
  return NextResponse.json({ biens, detail: derogatoiresExercice(biens, exercice), ecriture: fait });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("plan"), clientId: zId, id: zId, fiscalMethod: z.enum(["LINEAIRE", "DEGRESSIF"]).nullable(), fiscalLifeYears: z.number().int().min(1).max(50).nullable() }),
  z.object({ action: z.literal("comptabiliser"), clientId: zId, exercice: z.number().int() }),
]);
export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "plan") {
    const r = await prisma.fixedAsset.updateMany({ where: { id: b.id, clientId: b.clientId }, data: { fiscalMethod: b.fiscalMethod, fiscalLifeYears: b.fiscalLifeYears } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Immobilisation introuvable." }, { status: 404 });
  }
  const cle = `DEROG:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Écriture des amortissements dérogatoires déjà passée pour cet exercice." }, { status: 409 });
  const biens = await prisma.fixedAsset.findMany({ where: { clientId: b.clientId, disposalDate: null }, select: champs });
  const { comptes } = await chargerParametres(b.clientId);
  const lignes = lignesDerogatoires(derogatoiresExercice(biens, b.exercice), comptes, b.exercice);
  if (!lignes.length) return NextResponse.json({ error: "Aucun écart entre plans fiscal et comptable sur cet exercice." }, { status: 400 });
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `DEROG-${b.exercice}`, libelle: `Amortissements dérogatoires ${b.exercice}`, origine: "MODULE", sourceModule: cle, lignes });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture }, { status: 201 });
}
