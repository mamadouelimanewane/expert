import { NextResponse } from "next/server";
import {
  reconcilierTransactionsZeroTouch,
  calculerSyntheseRapprochement,
  type TransactionBancaireLigne,
  type EcritureComptableAttente,
} from "@/lib/ohada/rapprochement-zero-touch";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const transactions: TransactionBancaireLigne[] = Array.isArray(body.transactions) ? body.transactions : [];
    const ecritures: EcritureComptableAttente[] = Array.isArray(body.ecritures) ? body.ecritures : [];

    const propositions = reconcilierTransactionsZeroTouch(transactions, ecritures);
    const synthese = calculerSyntheseRapprochement(transactions, propositions);

    return NextResponse.json({
      success: true,
      synthese,
      propositions,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur lors du rapprochement bancaire Zero-Touch" },
      { status: 500 }
    );
  }
}
