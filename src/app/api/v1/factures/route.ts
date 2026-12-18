import { prismaSystem } from "@/lib/prisma";
import { authentifierCle, erreurApi, pagination, repondre } from "@/lib/api-publique";

// GET /api/v1/factures?statut=&dossier= : factures d'honoraires du cabinet.
const STATUTS = ["DRAFT", "SENT", "PAID", "OVERDUE", "CANCELLED"];
export async function GET(req: Request) {
  const a = await authentifierCle(req);
  if (a instanceof Response) return a;
  const u = new URL(req.url);
  const statut = u.searchParams.get("statut");
  const dossier = u.searchParams.get("dossier");
  if (statut && !STATUTS.includes(statut)) return erreurApi(400, "statut_invalide", `statut ∈ ${STATUTS.join(", ")}`);
  if (dossier && !/^[a-f0-9]{24}$/i.test(dossier)) return erreurApi(400, "dossier_invalide", "Identifiant de dossier invalide.");
  const { limite, decalage } = pagination(req);
  const where = { cabinetId: a.cabinetId, ...(statut ? { status: statut as "SENT" } : {}), ...(dossier ? { clientId: dossier } : {}) };
  const [total, factures] = await Promise.all([
    prismaSystem.invoice.count({ where }),
    prismaSystem.invoice.findMany({ where, orderBy: { issueDate: "desc" }, skip: decalage, take: limite,
      select: { id: true, invoiceNumber: true, clientId: true, issueDate: true, dueDate: true, paidDate: true, status: true, subtotal: true, taxRate: true, taxAmount: true, total: true, lines: true } }),
  ]);
  return repondre(a, req, {
    total, limite, decalage,
    donnees: factures.map((f) => ({ id: f.id, numero: f.invoiceNumber, dossier: f.clientId, emiseLe: f.issueDate, echeance: f.dueDate, payeeLe: f.paidDate, statut: f.status, montantHT: f.subtotal, tauxTVA: f.taxRate, montantTVA: f.taxAmount, montantTTC: f.total, lignes: f.lines, devise: "XOF" })),
  });
}
