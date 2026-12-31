import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import prisma from "@/lib/prisma";
import { isObjectId } from "@/lib/tenant-security";
import { obtenirBalance } from "@/lib/ohada/balance-source";
import { soldesDepuisBalance } from "@/lib/compta/balance-dossier";
import { signauxCloture } from "@/lib/cloture/signaux";
import { MARQUE_PIECE_A_RECLAMER } from "@/lib/relances/pieces-manquantes";

// GET ?clientId=&periode=AAAA-MM : points détectés automatiquement pour la clôture du dossier à cette fin de période.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const periode = u.searchParams.get("periode") ?? "";
  if (!isObjectId(clientId) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return NextResponse.json({ error: "clientId et période AAAA-MM requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable dans ce cabinet." }, { status: 404 });
  const annee = periode.slice(0, 4);
  const [{ balance, source }, brouillons, soumises, pieces] = await Promise.all([
    obtenirBalance(clientId, periode),
    prisma.ecritureComptable.count({ where: { cabinetId: session.cabinetId, clientId, statut: "BROUILLON", periode: { gte: `${annee}-01`, lte: periode } } }),
    prisma.ecritureComptable.count({ where: { cabinetId: session.cabinetId, clientId, statut: "BROUILLON", soumiseLe: { not: null }, periode: { gte: `${annee}-01`, lte: periode } } }),
    prisma.tpeJournal.count({ where: { cabinetId: session.cabinetId, clientId, imputationNote: { contains: MARQUE_PIECE_A_RECLAMER } } }),
  ]);
  const debit = balance.reduce((s, b) => s + (b.debit ?? 0), 0);
  const credit = balance.reduce((s, b) => s + (b.credit ?? 0), 0);
  const signaux = signauxCloture({ soldes: soldesDepuisBalance(balance), brouillons, soumises, piecesAReclamer: pieces, periode, equilibre: balance.length ? { debit, credit } : null });
  return NextResponse.json({ periode, source: source.type, comptes: balance.length, signaux });
}
