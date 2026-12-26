import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";

export const maxDuration = 60;

// GET : états financiers, flux de trésorerie, données de liasse et contrôles de concordance d'un dossier, tirés de sa balance.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const r = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in r) return NextResponse.json({ error: r.erreur }, { status: r.statut });
  const { balanceN1: _n1, ...reste } = r;
  void _n1;
  return NextResponse.json(reste);
}
