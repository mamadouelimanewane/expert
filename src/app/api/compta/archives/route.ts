import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { empreinteEcritures } from "@/lib/compta/provisions-sociales";
import { bornesExercice } from "@/lib/compta/serveur";

// Archivage scellé : empreinte SHA-256 des écritures validées d'un exercice, vérifiable à tout moment par recalcul.
async function calculer(clientId: string, exercice: number) {
  const { debut, fin } = await bornesExercice(clientId, exercice);
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, statut: "VALIDEE", date: { gte: debut, lte: fin } }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true } });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, date: { gte: debut, lte: fin } }, select: { ecritureId: true, compte: true, debit: true, credit: true, libelle: true } });
  const parE = new Map<string, typeof lignes>();
  for (const l of lignes) { const _l = parE.get(l.ecritureId); if (_l) _l.push(l); else parE.set(l.ecritureId, [l]); };
  return empreinteEcritures(ecritures.map((e) => ({ ...e, lignes: parE.get(e.id) ?? [] })));
}

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), verifier = u.searchParams.get("verifier");
  if (!clientId || !OBJECT_ID.test(clientId) || (verifier && !OBJECT_ID.test(verifier))) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  if (verifier) {
    const a = await prisma.archiveExercice.findFirst({ where: { id: verifier, clientId } });
    if (!a) return NextResponse.json({ error: "Archive introuvable." }, { status: 404 });
    const c = await calculer(clientId, a.exercice);
    return NextResponse.json({ conforme: c.empreinte === a.empreinte, recalcul: c, archive: a });
  }
  return NextResponse.json({ archives: await prisma.archiveExercice.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } }) });
}

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const c = await calculer(p.data.clientId, p.data.exercice);
  if (!c.nombreEcritures) return NextResponse.json({ error: "Aucune écriture validée sur cet exercice." }, { status: 400 });
  const a = await prisma.archiveExercice.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, exercice: p.data.exercice, ...c, scelleePar: session.email ?? null } });
  return NextResponse.json({ archive: a }, { status: 201 });
}
