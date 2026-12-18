import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { PORTEES, authentifierCle, erreurApi, pagination, repondre } from "@/lib/api-publique";

// GET  /api/v1/dossiers/{id}/ecritures?du=&au= : écritures du dossier.
// POST /api/v1/dossiers/{id}/ecritures : dépôt d'écritures depuis un logiciel
//      tiers (caisse, ERP, banque) — elles arrivent EN ATTENTE de validation.
type Ctx = { params: Promise<{ id: string }> };
const objectId = /^[a-f0-9]{24}$/i;

async function dossier(cabinetId: string, id: string) {
  if (!objectId.test(id)) return null;
  return prismaSystem.client.findFirst({ where: { id, cabinetId }, select: { id: true, companyName: true } });
}

export async function GET(req: Request, { params }: Ctx) {
  const a = await authentifierCle(req);
  if (a instanceof Response) return a;
  const { id } = await params;
  if (!(await dossier(a.cabinetId, id))) return erreurApi(404, "dossier_introuvable", "Dossier introuvable dans ce cabinet.");
  const u = new URL(req.url);
  const du = u.searchParams.get("du") ?? "0000-01-01", au = u.searchParams.get("au") ?? "9999-12-31";
  const { limite, decalage } = pagination(req);
  const toutes = (await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: a.cabinetId, clientId: id, status: { not: "REJECTED" } },
    select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, debitIntitule: true, creditCompte: true, creditIntitule: true, status: true, source: true, createdAt: true },
    orderBy: { createdAt: "asc" }, take: 200_000,
  })).map((e) => ({ ...e, date: normaliserDateISO(e.date) ?? e.date })).filter((e) => e.date >= du && e.date <= au);
  return repondre(a, req, {
    total: toutes.length, limite, decalage,
    donnees: toutes.slice(decalage, decalage + limite).map((e) => ({ id: e.id, date: e.date, libelle: e.libelle, montant: e.montant, debit: { compte: e.debitCompte, intitule: e.debitIntitule }, credit: { compte: e.creditCompte, intitule: e.creditIntitule }, statut: e.status, origine: e.source })),
  });
}

const ecriture = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  libelle: z.string().trim().min(1).max(300),
  montant: z.number().positive().max(1e13),
  debit: z.object({ compte: z.string().regex(/^\d{3,10}$/), intitule: z.string().trim().max(120).optional() }),
  credit: z.object({ compte: z.string().regex(/^\d{3,10}$/), intitule: z.string().trim().max(120).optional() }),
  reference: z.string().trim().max(100).optional(),
});
const corps = z.object({ ecritures: z.array(ecriture).min(1).max(1000), origine: z.string().trim().max(40).optional() });

export async function POST(req: Request, { params }: Ctx) {
  const a = await authentifierCle(req, PORTEES.ECRITURES);
  if (a instanceof Response) return a;
  const { id } = await params;
  const d = await dossier(a.cabinetId, id);
  if (!d) return erreurApi(404, "dossier_introuvable", "Dossier introuvable dans ce cabinet.");
  const brut = await req.json().catch(() => null);
  const p = corps.safeParse(brut);
  if (!p.success) return erreurApi(400, "corps_invalide", p.error.issues.slice(0, 5).map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; "));
  for (const periode of [...new Set(p.data.ecritures.map((e) => e.date.slice(0, 7)))]) {
    // Sans session, le client Prisma système est interrogé avec le cabinet explicite.
    const verrou = await prismaSystem.accountingPeriodLock.findFirst({ where: { cabinetId: a.cabinetId, clientId: id, periode }, select: { id: true } });
    if (verrou) return erreurApi(409, "periode_verrouillee", `Période ${periode} verrouillée : aucune écriture enregistrée.`);
  }
  const origine = (p.data.origine || "API").toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 40);
  const r = await prismaSystem.tpeJournal.createMany({
    data: p.data.ecritures.map((e) => ({
      cabinetId: a.cabinetId, clientId: id, periode: e.date.slice(0, 7), businessName: d.companyName || "Client", date: e.date, libelle: e.libelle,
      entree: e.montant, sortie: e.montant, montant: e.montant, source: `API_${origine}`.slice(0, 44), rawContent: e.reference ? `Réf. ${e.reference}` : null,
      confidenceScore: 1, imputationNote: "Écriture déposée par l'API publique : à valider.",
      debitCompte: e.debit.compte, debitIntitule: e.debit.intitule ?? "", creditCompte: e.credit.compte, creditIntitule: e.credit.intitule ?? "", status: "PENDING",
    })),
  });
  return repondre(a, req, { creees: r.count, statut: "PENDING" }, 201);
}
