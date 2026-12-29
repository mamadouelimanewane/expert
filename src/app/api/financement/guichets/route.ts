import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { guichetsPour, LIBELLE_BESOIN, type Besoin } from "@/lib/financement/guichets";
import { clientDuCabinet, listeClients } from "@/lib/financement/serveur";

// GET : guichets à examiner pour un profil (pays, besoins, dirigeante, start-up), éventuellement tiré d'un client.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const client = clientId ? await clientDuCabinet(session.cabinetId, clientId) : null;
  const pays = (u.searchParams.get("pays") || client?.country || "SN").toUpperCase().slice(0, 3);
  const besoins = (u.searchParams.get("besoins") || "").split(",").filter((b): b is Besoin => b in LIBELLE_BESOIN);
  const correspondances = guichetsPour({ pays, besoins, dirigeeParFemme: u.searchParams.get("femme") === "1", startup: u.searchParams.get("startup") === "1" });
  return NextResponse.json({ pays, besoins, correspondances, clients: await listeClients(session.cabinetId) });
}
