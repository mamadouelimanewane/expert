// Espace salarié (règles pures) : demandes possibles et attestation de salaire.

export const TYPES_DEMANDE_SALARIE = {
  CONGE: "Demande de congé ou d'absence",
  ATTESTATION: "Attestation (travail, salaire)",
  CORRECTION: "Correction de mes informations",
  AVANCE: "Avance ou acompte sur salaire",
  AUTRE: "Autre demande",
} as const;
export type TypeDemandeSalarie = keyof typeof TYPES_DEMANDE_SALARIE;

/** Bulletins visibles par le salarié : seulement ceux d'une paie validée ou payée. */
export const STATUTS_VISIBLES = ["VALIDATED", "PAID"];

export type BulletinResume = { periode: string; brut: number; net: number; creeLe: string };

/** Cumuls des 12 derniers bulletins pour l'attestation de salaire. */
export function cumulsAttestation(bulletins: BulletinResume[]): { nombre: number; brut: number; net: number; netMoyen: number; premier: string | null; dernier: string | null } {
  const tries = [...bulletins].sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 12);
  const brut = tries.reduce((s, b) => s + b.brut, 0);
  const net = tries.reduce((s, b) => s + b.net, 0);
  return { nombre: tries.length, brut: Math.round(brut), net: Math.round(net), netMoyen: tries.length ? Math.round(net / tries.length) : 0, premier: tries.at(-1)?.periode ?? null, dernier: tries[0]?.periode ?? null };
}
