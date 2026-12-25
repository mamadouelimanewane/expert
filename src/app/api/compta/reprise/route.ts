import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { normaliserDateISO } from "@/lib/validation";
import { creerEcriture } from "@/lib/compta/serveur";

// Reprise des écritures simplifiées approuvées (pièces, mobile money, TPE) d'un mois en brouillons du journal OD,
// pour révision puis validation. Une ligne déjà reprise ne l'est jamais deux fois (référence de pièce TPE-<id>).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, periode: z.string().regex(/^\d{4}-\d{2}$/) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, periode } = p.data;
  const sources = (await prisma.tpeJournal.findMany({ where: { clientId, status: { in: ["APPROVED", "EXPORTED"] } }, take: 20000 }))
    .map((t) => ({ ...t, date: normaliserDateISO(t.date) ?? t.date })).filter((t) => t.date.startsWith(periode) && t.montant > 0);
  const deja = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, origine: "REPRISE", piece: { in: sources.map((s) => `TPE-${s.id}`) } }, select: { piece: true } })).map((e) => e.piece));
  let reprises = 0; const erreurs: string[] = [];
  for (const t of sources) {
    if (deja.has(`TPE-${t.id}`)) continue;
    const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, journal: "OD", date: t.date.slice(0, 10), piece: `TPE-${t.id}`, libelle: t.libelle || "Écriture reprise", origine: "REPRISE", lignes: [{ compte: t.debitCompte, libelle: t.debitIntitule || t.libelle, debit: t.montant, credit: 0 }, { compte: t.creditCompte, libelle: t.creditIntitule || t.libelle, debit: 0, credit: t.montant }] });
    if (r.erreurs) erreurs.push(`${t.date.slice(0, 10)} ${t.libelle} : ${r.erreurs[0]}`); else reprises++;
  }
  return NextResponse.json({ reprises, dejaReprises: deja.size, erreurs: erreurs.slice(0, 20) });
}
