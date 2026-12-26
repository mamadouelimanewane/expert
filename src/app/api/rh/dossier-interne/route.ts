import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { chargerParametres, dossierInterne, estDirection } from "@/lib/rh/serveur";

// GET : dossier interne du cabinet (s'il existe).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  return NextResponse.json({ dossier: await dossierInterne(session.cabinetId, false) });
}

// POST : crée le dossier interne (le cabinet employeur) pour sa propre paie et sa comptabilité.
export async function POST() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  return NextResponse.json({ dossier: await dossierInterne(session.cabinetId, true) }, { status: 201 });
}
