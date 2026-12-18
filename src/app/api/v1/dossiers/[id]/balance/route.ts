import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { authentifierCle, erreurApi, repondre } from "@/lib/api-publique";
import { balanceDepuisEcritures } from "@/lib/audit/controle-etats";

// GET /api/v1/dossiers/{id}/balance?date=AAAA-MM-JJ&validees=1 : soldes par compte.
type Ctx = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: Ctx) {
  const a = await authentifierCle(req);
  if (a instanceof Response) return a;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return erreurApi(400, "dossier_invalide", "Identifiant de dossier invalide.");
  const u = new URL(req.url);
  const date = u.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return erreurApi(400, "date_invalide", "date au format AAAA-MM-JJ.");
  const validees = u.searchParams.get("validees") === "1";
  const client = await prismaSystem.client.findFirst({ where: { id, cabinetId: a.cabinetId }, select: { id: true } });
  if (!client) return erreurApi(404, "dossier_introuvable", "Dossier introuvable dans ce cabinet.");
  const lignes = (await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: a.cabinetId, clientId: id, status: validees ? { in: ["APPROVED", "EXPORTED"] } : { not: "REJECTED" } },
    select: { date: true, montant: true, debitCompte: true, creditCompte: true }, take: 200_000,
  })).map((l) => ({ ...l, date: normaliserDateISO(l.date) ?? "" })).filter((l) => l.date);
  const b = balanceDepuisEcritures(lignes, date);
  return repondre(a, req, { dossier: id, date, ecrituresValideesSeulement: validees, totalDebit: Math.round(b.totalDebit), totalCredit: Math.round(b.totalCredit), devise: "XOF", soldes: b.soldes.map((s) => ({ compte: s.compte, solde: s.solde, sens: s.solde >= 0 ? "D" : "C" })) });
}
