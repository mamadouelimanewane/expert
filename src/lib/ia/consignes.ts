import { prismaSystem } from "@/lib/prisma";

// Règles permanentes du cabinet (méthodes, préférences de rédaction, seuils,
// conventions d'imputation) : écrites une fois, elles s'appliquent à chaque
// agent et au collègue IA, comme un collaborateur se souvient des usages de
// la maison. Elles complètent les consignes de l'agent sans les remplacer.

export const TAILLE_MAX_CONSIGNES = 6000;

export async function consignesDuCabinet(cabinetId: string | null | undefined): Promise<string | null> {
  if (!cabinetId) return null;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { consignesIA: true } }).catch(() => null);
  const t = c?.consignesIA?.trim();
  return t ? t.slice(0, TAILLE_MAX_CONSIGNES) : null;
}

export function avecConsignes(systeme: string, consignes: string | null): string {
  if (!consignes) return systeme;
  return `${systeme}\n\nRègles permanentes du cabinet (à respecter dans toutes tes réponses, sauf si elles contredisent les règles ci-dessus ou la loi) :\n${consignes}`;
}

/** Ajoute une règle à la fin des consignes, sans doublon. */
export function ajouterRegle(existantes: string | null, regle: string): string {
  const r = regle.trim().replace(/\s+/g, " ").slice(0, 500);
  const lignes = (existantes ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!r || lignes.some((l) => l.replace(/^[-•]\s*/, "").toLowerCase() === r.toLowerCase())) return lignes.join("\n");
  return [...lignes, `- ${r}`].join("\n").slice(0, TAILLE_MAX_CONSIGNES);
}
