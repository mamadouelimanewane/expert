// Écritures d'inventaire (régularisations de fin d'exercice), extournées au premier jour de l'exercice suivant.
import type { Ligne } from "./journal";
import { COMPTES_PAR_DEFAUT, type ComptesDossier } from "./parametres";

export type TypeInventaire = "CCA" | "PCA" | "FNP" | "FAE" | "CAP";
export const LIBELLES_INVENTAIRE: Record<TypeInventaire, string> = {
  CCA: "Charge constatée d'avance", PCA: "Produit constaté d'avance", FNP: "Facture fournisseur non parvenue", FAE: "Facture client à établir", CAP: "Charge de personnel à payer",
};
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Montants hors taxes : la TVA se constate à réception ou émission de la facture. */
export function lignesInventaire(type: TypeInventaire, compteGestion: string, montant: number, libelle: string, comptes: Partial<ComptesDossier> = {}): { lignes: Ligne[]; erreur?: string } {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const m = r2(montant);
  if (!(m > 0)) return { lignes: [], erreur: "Montant positif requis." };
  const charge = /^6/.test(compteGestion), produit = /^7/.test(compteGestion);
  if ((type === "CCA" || type === "FNP" || type === "CAP") && !charge) return { lignes: [], erreur: "Indiquez un compte de charge (classe 6)." };
  if ((type === "PCA" || type === "FAE") && !produit) return { lignes: [], erreur: "Indiquez un compte de produit (classe 7)." };
  if (type === "CAP" && !/^66/.test(compteGestion)) return { lignes: [], erreur: "Une charge de personnel à payer porte sur un compte 66." };
  const L = (compte: string, debit: number, credit: number): Ligne => ({ compte, libelle, debit, credit });
  switch (type) {
    case "CCA": return { lignes: [L(k.chargesAvance, m, 0), L(compteGestion, 0, m)] };
    case "PCA": return { lignes: [L(compteGestion, m, 0), L(k.produitsAvance, 0, m)] };
    case "FNP": return { lignes: [L(compteGestion, m, 0), L(k.fournisseursFNP, 0, m)] };
    case "FAE": return { lignes: [L(k.clientsFAE, m, 0), L(compteGestion, 0, m)] };
    case "CAP": return { lignes: [L(compteGestion, m, 0), L(k.chargesAPayer, 0, m)] };
  }
}
