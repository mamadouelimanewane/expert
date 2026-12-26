import { prismaSystem } from "@/lib/prisma";

// Codes promotionnels sur les abonnements.

export type RegleCode = { code: string; pourcentage: number; offre: string | null; periodicite: string | null; debut: Date; fin: Date | null; utilisationsMax: number | null; actif: boolean };

export function normaliserCode(c: string): string { return c.trim().toUpperCase().replace(/\s+/g, ""); }
export function codeValide(c: string): boolean { return /^[A-Z0-9-]{3,30}$/.test(c); }

/** Le code s'applique-t-il à ce paiement ? */
export function remiseApplicable(r: RegleCode | null, demande: { offre: string; periodicite: string; utilisations: number }, maintenant = new Date()): { ok: true; pourcentage: number } | { ok: false; raison: string } {
  if (!r || !r.actif) return { ok: false, raison: "Code inconnu ou désactivé." };
  if (r.debut > maintenant) return { ok: false, raison: "Ce code n'est pas encore valable." };
  if (r.fin && r.fin <= maintenant) return { ok: false, raison: "Ce code a expiré." };
  if (r.offre && r.offre !== demande.offre) return { ok: false, raison: `Ce code vaut seulement pour l'offre ${r.offre === "GOLD" ? "Gold" : "Pro"}.` };
  if (r.periodicite && r.periodicite !== demande.periodicite) return { ok: false, raison: `Ce code vaut seulement pour un paiement ${r.periodicite === "ANNUEL" ? "annuel" : "mensuel"}.` };
  if (r.utilisationsMax !== null && demande.utilisations >= r.utilisationsMax) return { ok: false, raison: "Ce code a atteint son nombre d'utilisations." };
  if (r.pourcentage <= 0 || r.pourcentage > 100) return { ok: false, raison: "Code mal paramétré." };
  return { ok: true, pourcentage: r.pourcentage };
}

export function montantRemise(montant: number, pourcentage: number): { montant: number; remise: number } {
  const remise = Math.round((montant * pourcentage) / 100);
  return { montant: Math.max(0, montant - remise), remise };
}

/** Cherche et évalue un code pour un paiement (utilisations = paiements confirmés avec ce code). */
export async function evaluerCode(codeSaisi: string, offre: string, periodicite: string) {
  const code = normaliserCode(codeSaisi);
  if (!codeValide(code)) return { ok: false as const, raison: "Code invalide." };
  const r = await prismaSystem.codePromo.findUnique({ where: { code } });
  const utilisations = r ? await prismaSystem.paiementAbonnement.count({ where: { codePromo: code, statut: "PAYE" } }) : 0;
  const res = remiseApplicable(r, { offre, periodicite, utilisations });
  return res.ok ? { ...res, code, description: r!.description } : res;
}
