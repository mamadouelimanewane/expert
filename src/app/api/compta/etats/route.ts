import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { balance, resultatExercice } from "@/lib/compta/journal";
import { intituleCompte } from "@/lib/compta/plan";

// Balance de l'exercice (écritures validées, brouillard en option) et grand livre d'un compte.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  const avecBrouillard = u.searchParams.get("brouillard") === "1";
  const compte = u.searchParams.get("compte");
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, ...(avecBrouillard ? {} : { validee: true }) }, select: { id: true, compte: true, debit: true, credit: true, date: true, libelle: true, lettrage: true, validee: true, ecritureId: true }, take: 200000 });
  const b = balance(lignes);
  let grandLivre = null;
  if (compte) {
    const du = lignes.filter((l) => l.compte.startsWith(compte)).sort((a, b) => a.date.getTime() - b.date.getTime());
    const ecr = await prisma.ecritureComptable.findMany({ where: { id: { in: [...new Set(du.map((l) => l.ecritureId))] } }, select: { id: true, journal: true, numero: true, piece: true } });
    let solde = 0;
    grandLivre = { compte, intitule: intituleCompte(compte), lignes: du.map((l) => { solde += l.debit - l.credit; const e = ecr.find((x) => x.id === l.ecritureId); return { ...l, journal: e?.journal, numero: e?.numero, piece: e?.piece, solde: Math.round(solde * 100) / 100 }; }) };
  }
  return NextResponse.json({ exercice, balance: b, resultat: resultatExercice(lignes), equilibree: b.totaux.debit === b.totaux.credit, grandLivre });
}
