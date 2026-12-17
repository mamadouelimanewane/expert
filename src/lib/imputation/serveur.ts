import { prismaSystem } from "@/lib/prisma";
import { cleLibelle, estAttente, type Memoire, type Sens } from "./memoire";

/**
 * Enregistre ce que le cabinet a décidé pour une ligne : une validation telle
 * quelle renforce la mémoire, une correction la remplace.
 */
export async function apprendreImputation(p: {
  cabinetId: string;
  clientId: string;
  libelle: string;
  sens: Sens;
  debitCompte: string;
  debitIntitule: string;
  creditCompte: string;
  creditIntitule: string;
  corrigee: boolean;
}) {
  const cle = cleLibelle(p.libelle);
  if (!cle) return null;
  if (estAttente(p.sens === "sortie" ? p.debitCompte : p.creditCompte)) return null;
  const comptes = { debitCompte: p.debitCompte, debitIntitule: p.debitIntitule, creditCompte: p.creditCompte, creditIntitule: p.creditIntitule };
  const existante = await prismaSystem.memoireImputation.findFirst({ where: { cabinetId: p.cabinetId, clientId: p.clientId, cle, sens: p.sens } });
  if (!existante) {
    return prismaSystem.memoireImputation.create({
      data: { cabinetId: p.cabinetId, clientId: p.clientId, cle, sens: p.sens, libelleExemple: p.libelle.slice(0, 200), ...comptes, validations: 1, corrections: p.corrigee ? 1 : 0, derniereFois: new Date() },
    });
  }
  const memesComptes = existante.debitCompte === p.debitCompte && existante.creditCompte === p.creditCompte;
  return prismaSystem.memoireImputation.update({
    where: { id: existante.id },
    data: memesComptes
      ? { validations: { increment: 1 }, derniereFois: new Date() }
      // Nouvelle décision : elle remplace l'ancienne et repart d'une validation.
      : { ...comptes, libelleExemple: p.libelle.slice(0, 200), validations: 1, corrections: { increment: 1 }, derniereFois: new Date() },
  });
}

/** Mémoires d'un dossier, indexées par « sens|clé ». */
export async function memoiresDuDossier(cabinetId: string, clientId: string) {
  const lignes = await prismaSystem.memoireImputation.findMany({ where: { cabinetId, clientId }, take: 5000 });
  const index = new Map<string, Memoire & { libelleExemple: string }>();
  for (const l of lignes) index.set(`${l.sens}|${l.cle}`, l);
  return index;
}
