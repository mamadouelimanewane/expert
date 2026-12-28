import { NextResponse } from "next/server";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { etatsClotureContinue, rafraichirClotureContinue } from "@/lib/cloture/continue-serveur";
import { moisCourant, synthese } from "@/lib/cloture/continue";

export const maxDuration = 300;

// GET : état « prêt à clôturer » de chaque dossier pour le mois en cours.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const etats = await etatsClotureContinue(session.cabinetId);
  return NextResponse.json({ periode: moisCourant(), synthese: synthese(etats), dossiers: etats });
}

// POST : recalcul immédiat sur tous les dossiers qui ont des écritures (sans IA).
export async function POST() {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const r = await rafraichirClotureContinue({ cabinetId: session.cabinetId, tempsMaxMs: 240_000, userId: session.id });
  const etats = await etatsClotureContinue(session.cabinetId);
  return NextResponse.json({ ...r, synthese: synthese(etats), dossiers: etats });
}
