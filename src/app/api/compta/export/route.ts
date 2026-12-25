import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { fichierEcritures } from "@/lib/compta/journal";

// Fichier des écritures validées de l'exercice (colonnes du format FEC).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  const [ecritures, journaux] = await Promise.all([
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, orderBy: [{ journal: "asc" }, { numero: "asc" }], take: 100000 }),
    prisma.journalComptable.findMany({ where: { clientId } }),
  ]);
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecritures.map((e) => e.id) } } });
  const csv = fichierEcritures(ecritures.map((e) => ({ ...e, journalLib: journaux.find((j) => j.code === e.journal)?.libelle ?? e.journal, lignes: lignes.filter((l) => l.ecritureId === e.id) })));
  return new NextResponse("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ecritures-${exercice}.csv"` } });
}
