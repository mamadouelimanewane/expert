import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { balance, resultatExercice } from "@/lib/compta/journal";
import { intituleCompte } from "@/lib/compta/plan";

// Balance de l'exercice (écritures validées, brouillard en option) et grand livre d'un compte.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  const avecBrouillard = u.searchParams.get("brouillard") === "1";
  const compte = u.searchParams.get("compte");
  // Balance calculée par la base (agrégation par compte) : tient les gros dossiers sans tout charger.
  const where = { clientId, exercice, ...(avecBrouillard ? {} : { validee: true }) };
  const agregats = (await prisma.ligneEcriture.groupBy({ by: ["compte"], where, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const b = balance(agregats);
  const lignes = compte ? await prisma.ligneEcriture.findMany({ where: { ...where, compte: { startsWith: compte } }, select: { id: true, compte: true, debit: true, credit: true, date: true, libelle: true, lettrage: true, lettragePartiel: true, devise: true, validee: true, ecritureId: true }, take: 50000 }) : [];
  let grandLivre = null;
  if (compte) {
    const du = lignes.filter((l) => l.compte.startsWith(compte)).sort((a, b) => a.date.getTime() - b.date.getTime());
    const ecr = await prisma.ecritureComptable.findMany({ where: { id: { in: [...new Set(du.map((l) => l.ecritureId))] } }, select: { id: true, journal: true, numero: true, piece: true } });
    let solde = 0;
    grandLivre = { compte, intitule: intituleCompte(compte), lignes: du.map((l) => { solde += l.debit - l.credit; const e = ecr.find((x) => x.id === l.ecritureId); return { ...l, journal: e?.journal, numero: e?.numero, piece: e?.piece, solde: Math.round(solde * 100) / 100 }; }) };
  }
  return NextResponse.json({ exercice, balance: b, resultat: resultatExercice(agregats), equilibree: b.totaux.debit === b.totaux.credit, grandLivre });
}
