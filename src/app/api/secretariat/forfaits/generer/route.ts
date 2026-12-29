import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { genererFacturesRecurrentes } from "@/lib/facturation/recurrente";

// POST : génère tout de suite, pour ce cabinet, les factures en brouillon des forfaits arrivés à échéance
// (le passage quotidien le fait sinon). Rien n'est envoyé au client.
export async function POST() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const r = await genererFacturesRecurrentes(new Date(), session.cabinetId);
  return NextResponse.json({ factures: r.factures, erreurs: r.erreurs.length });
}
