import type { CompteBalance } from "@/lib/ohada/types";

export type LigneSolde = { compte: string; libelle: string; soldeDebiteur: number; soldeCrediteur: number };

/** Cumuls débit/crédit → soldes débiteur/créditeur (un seul des deux non nul), comptes soldés retirés. */
export function soldesDepuisBalance(balance: CompteBalance[]): LigneSolde[] {
  return balance
    .map((b) => {
      const s = Math.round(((b.debit ?? 0) - (b.credit ?? 0)) * 100) / 100;
      return { compte: String(b.numero), libelle: b.intitule || String(b.numero), soldeDebiteur: s > 0 ? s : 0, soldeCrediteur: s < 0 ? -s : 0 };
    })
    .filter((l) => l.soldeDebiteur || l.soldeCrediteur)
    .sort((a, b) => a.compte.localeCompare(b.compte));
}
