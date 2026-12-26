import type { PrismaClient } from "@prisma/client";

// Mode maintenance : quand il est actif en lecture seule, les écritures des
// cabinets sont refusées (les lectures restent possibles). Valeur relue au
// plus toutes les 30 secondes.

export const CLE_MAINTENANCE = "maintenance";
export type EtatMaintenance = { active: boolean; lectureSeule: boolean; message: string; fin: string | null };
const ARRET: EtatMaintenance = { active: false, lectureSeule: false, message: "", fin: null };

let cache: { valeur: EtatMaintenance; expire: number } | null = null;

export function lireEtat(valeur: unknown): EtatMaintenance {
  const v = (valeur ?? {}) as Partial<EtatMaintenance>;
  return { active: v.active === true, lectureSeule: v.active === true && v.lectureSeule !== false, message: typeof v.message === "string" ? v.message : "", fin: typeof v.fin === "string" ? v.fin : null };
}

export async function etatMaintenance(client: PrismaClient): Promise<EtatMaintenance> {
  if (cache && cache.expire > Date.now()) return cache.valeur;
  try {
    const p = await client.parametrePlateforme.findUnique({ where: { cle: CLE_MAINTENANCE } });
    cache = { valeur: lireEtat(p?.valeur), expire: Date.now() + 30_000 };
  } catch { cache = { valeur: ARRET, expire: Date.now() + 10_000 }; }
  return cache.valeur;
}

export function viderCacheMaintenance() { cache = null; }

export class MaintenanceEnCours extends Error {
  constructor(message: string) { super(message || "Maintenance en cours : l'application est temporairement en lecture seule. Vos données sont consultables ; réessayez d'enregistrer dans quelques minutes."); }
}
