import { prismaSystem } from "@/lib/prisma";
import { PARAMS_VIDES, type ParamsPaie } from "@/lib/payroll/parametrable";

/** Derniers paramètres validés par le cabinet pour un pays, ou null. */
export async function paramsValides(cabinetId: string | null | undefined, pays: string): Promise<(ParamsPaie & { id: string; sources: { libelle: string; url: string }[] }) | null> {
  if (!cabinetId) return null;
  const p = await prismaSystem.parametresPaie.findFirst({ where: { cabinetId, pays: pays.toUpperCase(), statut: "VALIDE" }, orderBy: { valideLe: "desc" } });
  return p ? versParams(p) : null;
}

export function versParams(p: { id: string; pays: string; version: string; cotisations: unknown; bareme: unknown; options: unknown; sources: unknown }) {
  const vide = PARAMS_VIDES(p.pays);
  return {
    id: p.id, pays: p.pays, version: p.version,
    cotisations: (Array.isArray(p.cotisations) ? p.cotisations : []) as ParamsPaie["cotisations"],
    bareme: { ...vide.bareme, ...((p.bareme ?? {}) as object) } as ParamsPaie["bareme"],
    options: { ...vide.options, ...((p.options ?? {}) as object) } as ParamsPaie["options"],
    sources: (Array.isArray(p.sources) ? p.sources : []) as { libelle: string; url: string }[],
  };
}
