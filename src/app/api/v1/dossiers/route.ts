import { prismaSystem } from "@/lib/prisma";
import { authentifierCle, pagination, repondre } from "@/lib/api-publique";

// GET /api/v1/dossiers : dossiers clients du cabinet.
export async function GET(req: Request) {
  const a = await authentifierCle(req);
  if (a instanceof Response) return a;
  const { limite, decalage } = pagination(req);
  const [total, dossiers] = await Promise.all([
    prismaSystem.client.count({ where: { cabinetId: a.cabinetId } }),
    prismaSystem.client.findMany({
      where: { cabinetId: a.cabinetId }, orderBy: { createdAt: "asc" }, skip: decalage, take: limite,
      select: { id: true, companyName: true, firstName: true, lastName: true, email: true, phone: true, ninea: true, rccm: true, sector: true, country: true, isActive: true, createdAt: true },
    }),
  ]);
  return repondre(a, req, {
    total, limite, decalage,
    donnees: dossiers.map((c) => ({ id: c.id, nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" "), email: c.email, telephone: c.phone, ninea: c.ninea, rccm: c.rccm, secteur: c.sector, pays: c.country, actif: c.isActive, creeLe: c.createdAt })),
  });
}
