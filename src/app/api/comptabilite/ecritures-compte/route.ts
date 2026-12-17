import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { normaliserDateISO } from "@/lib/validation";

// GET ?clientId=&compte=&periode=AAAA|AAAA-MM : écritures qui expliquent le solde d'un compte (lien revue analytique → détail).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const compte = (u.searchParams.get("compte") ?? "").replace(/\D/g, "");
  const periode = u.searchParams.get("periode") ?? "";
  if (!session.cabinetId || !isObjectId(clientId) || compte.length < 2 || !/^\d{4}(-\d{2})?$/.test(periode)) return NextResponse.json({ error: "clientId, compte et periode requis." }, { status: 400 });
  const lignes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" }, OR: [{ debitCompte: { startsWith: compte } }, { creditCompte: { startsWith: compte } }] },
    select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true, status: true, source: true },
    take: 5000,
  });
  const retenues = lignes
    .map((l) => ({ ...l, date: normaliserDateISO(l.date) ?? l.date, sens: l.debitCompte.startsWith(compte) ? "D" : "C" }))
    .filter((l) => l.date.startsWith(periode))
    .sort((a, b) => b.montant - a.montant);
  const total = retenues.reduce((s, l) => s + (l.sens === "D" ? l.montant : -l.montant), 0);
  return NextResponse.json({ nombre: retenues.length, soldeMouvements: Math.round(total), ecritures: retenues.slice(0, 50) });
}
