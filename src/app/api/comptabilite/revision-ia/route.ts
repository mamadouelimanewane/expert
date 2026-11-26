import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import {
  réaliserRevisionComptable,
  type LigneBalance,
  type ÉcritureJournal,
} from "@/lib/ohada/revision-comptable-ia";

/**
 * POST /api/comptabilite/revision-ia
 * Révision comptable assistée par IA — Analyse balance + journal.
 * Corps attendu : { balance: LigneBalance[], écritures: ÉcritureJournal[] }
 */
export async function POST(request: NextRequest) {
  const { denied } = await requireStaff();
  if (denied) return denied;

  let body: { balance?: LigneBalance[]; écritures?: ÉcritureJournal[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 }
    );
  }

  const balance: LigneBalance[] = Array.isArray(body.balance)
    ? body.balance
    : [];
  const écritures: ÉcritureJournal[] = Array.isArray(body.écritures)
    ? body.écritures
    : [];

  if (balance.length === 0 && écritures.length === 0) {
    return NextResponse.json(
      { error: "Au moins une balance ou des écritures de journal sont requises." },
      { status: 422 }
    );
  }

  try {
    const résultat = réaliserRevisionComptable(balance, écritures);
    return NextResponse.json(résultat);
  } catch (err) {
    console.error("[revision-ia] Erreur moteur:", err);
    return NextResponse.json(
      { error: "Erreur interne lors de la révision comptable." },
      { status: 500 }
    );
  }
}
