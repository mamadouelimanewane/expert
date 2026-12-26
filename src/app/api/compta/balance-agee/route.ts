import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { balanceAgee } from "@/lib/compta/cloture-avancee";

// GET ?clientId&exercice&type=CLIENT|FOURNISSEUR&date=AAAA-MM-JJ : balance âgée des tiers à la date d'arrêté (fin d'exercice par défaut).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  const type = u.searchParams.get("type") === "FOURNISSEUR" ? "FOURNISSEUR" : "CLIENT";
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const { fin } = await bornesExercice(clientId, exercice);
  const d = u.searchParams.get("date");
  const arrete = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00Z`) : fin;
  const [lignes, tiers] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, validee: true, lettrage: null, tiersId: { not: null }, compte: { startsWith: type === "CLIENT" ? "41" : "40" }, date: { lte: arrete } }, select: { tiersId: true, compte: true, debit: true, credit: true, date: true, echeance: true }, take: 300000 }),
    prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true } }),
  ]);
  const b = balanceAgee(lignes.map((l) => ({ ...l, tiersId: l.tiersId! })), new Map(tiers.map((t) => [t.id, t.nom])), arrete, type);
  return NextResponse.json({ type, arrete: arrete.toISOString().slice(0, 10), ...b });
}
