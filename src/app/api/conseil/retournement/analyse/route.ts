import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { soldesExercice } from "@/lib/cac/serveur";
import { passifParCategorie } from "@/lib/conseil/retournement";
import { clientDuCabinet, OBJECT_ID } from "@/lib/financement/serveur";

// GET ?clientId&exercice : passif exigible par catégorie, résultat et trésorerie d'après la balance validée.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url).searchParams;
  const clientId = u.get("clientId") ?? "";
  if (!OBJECT_ID.test(clientId) || !(await clientDuCabinet(session.cabinetId, clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const exercice = Number(u.get("exercice")) || new Date().getUTCFullYear();
  const soldes = await soldesExercice(clientId, exercice);
  const resultat = -soldes.filter((s) => /^[678]/.test(s.compte)).reduce((t, s) => t + s.solde, 0);
  const capital = -soldes.filter((s) => s.compte.startsWith("101")).reduce((t, s) => t + s.solde, 0);
  return NextResponse.json({ exercice, soldesDisponibles: soldes.length > 0, soldes: soldes.filter((s) => /^(1|4|5)/.test(s.compte)), passif: passifParCategorie(soldes), resultat: Math.round(resultat), capitalSocial: capital > 0 ? Math.round(capital) : null });
}
