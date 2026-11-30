/**
 * Moteur de Décaissement de Masse (Bulk Payout) Wave Business & Orange Money.
 * Permet de structurer les ordres de virements pour les salaires nets et règlements fournisseurs,
 * de calculer les commissions de transfert et de générer l'écriture comptable SYSCOHADA associée.
 */

export interface DestinatairePayout {
    id: string;
    type: "SALARIE" | "FOURNISSEUR";
    nom: string;
    matriculeOuRef: string;
    telephone: string;
    operateur: "WAVE" | "ORANGE_MONEY" | "MTN_MOMO";
    montantNet: number;
    statut: "EN_ATTENTE" | "VALIDE" | "EXECUTE" | "ECHEC";
    compteOHADA: string; // 421100 ou 401100
}

export interface OrdreVirementGroupe {
    id: string;
    date: string;
    titre: string;
    operateurPrincipal: "WAVE" | "ORANGE_MONEY";
    totalNetPayer: number;
    fraisOperateur: number; // 0.5% ou 1%
    nombreBeneficiaires: number;
    statut: "BROUILLON" | "VALIDE_DIRIGEANT" | "EXECUTE_EN_BANQUE";
    ecritureComptable: {
        debitComptesTiers: { compte: string; intitule: string; montant: number }[];
        debitFrais: { compte: string; intitule: string; montant: number };
        creditCompteTresorerie: { compte: string; intitule: string; montant: number };
    };
}

export const TAUX_COMMISSION_PAYOUT: Record<string, number> = {
    WAVE: 0.008, // 0.8% négocié en B2B
    ORANGE_MONEY: 0.01, // 1.0% standard
    MTN_MOMO: 0.01, // 1.0%
};

export function calculerFraisPayout(montant: number, operateur: "WAVE" | "ORANGE_MONEY" | "MTN_MOMO"): number {
    const taux = TAUX_COMMISSION_PAYOUT[operateur] || 0.01;
    return Math.round(montant * taux);
}

export function genererEcritureComptablePayout(
    ordre: {
        type: "SALAIRES" | "FOURNISSEURS";
        operateur: "WAVE" | "ORANGE_MONEY";
        totalNet: number;
        frais: number;
    }
) {
    const compteCredit = ordre.operateur === "WAVE" ? "582100" : "582200";
    const intituleCredit = ordre.operateur === "WAVE" ? "Virements internes Wave Business" : "Virements internes Orange Money";
    const compteDebitPrincipal = ordre.type === "SALAIRES" ? "421100" : "401100";
    const intituleDebitPrincipal = ordre.type === "SALAIRES" ? "Personnel, rémunérations dues (Salaires nets)" : "Fournisseurs d'exploitation réglés";

    return {
        journal: "OD",
        lignes: [
            {
                compte: compteDebitPrincipal,
                intitule: intituleDebitPrincipal,
                debit: ordre.totalNet,
                credit: 0,
            },
            {
                compte: "631100",
                intitule: "Commissions bancaires et frais Mobile Money Payout",
                debit: ordre.frais,
                credit: 0,
            },
            {
                compte: compteCredit,
                intitule: intituleCredit,
                debit: 0,
                credit: ordre.totalNet + ordre.frais,
            },
        ],
    };
}
