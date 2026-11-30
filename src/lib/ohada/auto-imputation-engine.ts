/**
 * Moteur d'imputation prédictive SYSCOHADA et règles d'auto-lettrage.
 * Analyse les libellés bancaires et factures pour proposer le compte OHADA adéquat
 * avec un score de confiance et une justification contextuelle.
 */

export interface ImputationRule {
    pattern: RegExp;
    compteDebit: string;
    compteCredit: string;
    intituleDebit: string;
    intituleCredit: string;
    categorie: string;
    tauxTVA?: number;
    confiance: number;
    description: string;
}

export const OHADA_RULES: ImputationRule[] = [
    // Télécom & Internet
    {
        pattern: /orange|sonatel|mtn|moov|airtel|free\s*sn|expresso/i,
        compteDebit: "628100",
        compteCredit: "401100",
        intituleDebit: "Frais de télécommunications",
        intituleCredit: "Fournisseurs d'exploitation",
        categorie: "Télécom & Internet",
        tauxTVA: 18,
        confiance: 0.96,
        description: "Abonnements et consommations téléphonie/internet professionnel (Art. 628 SYSCOHADA)",
    },
    // Électricité & Eau
    {
        pattern: /senelec|cie\s*ci|sde|sdeen|edm|soneb|sodeci/i,
        compteDebit: "605100",
        compteCredit: "401100",
        intituleDebit: "Fournitures non stockables (Eau, Énergie)",
        intituleCredit: "Fournisseurs d'exploitation",
        categorie: "Énergie & Fluides",
        tauxTVA: 18,
        confiance: 0.98,
        description: "Factures d'eau et d'électricité des locaux d'exploitation (Art. 605 SYSCOHADA)",
    },
    // Carburant & Transports
    {
        pattern: /total|shell|ola\s*energy|vivo\s*energy|petrosen|oryx|corlay/i,
        compteDebit: "605300",
        compteCredit: "401100",
        intituleDebit: "Carburants et lubrifiants",
        intituleCredit: "Fournisseurs d'exploitation",
        categorie: "Transport & Carburant",
        tauxTVA: 18,
        confiance: 0.94,
        description: "Carburant flottes et véhicules de service",
    },
    // Frais Bancaires & Mobile Money
    {
        pattern: /frais\s*tenue|commission\s*bancaire|agios|frais\s*virement|wave\s*frais|om\s*frais/i,
        compteDebit: "631100",
        compteCredit: "521100",
        intituleDebit: "Frais bancaires et commissions",
        intituleCredit: "Banque locale",
        categorie: "Services Financiers",
        tauxTVA: 10, // TOB ou TVA bancaire selon pays
        confiance: 0.97,
        description: "Commissions de tenue de compte et opérations bancaires (Art. 631)",
    },
    // Virements internes et Mobile Money (Wave, Orange Money)
    {
        pattern: /wave\s*transfer|retrait\s*wave|rechargement\s*om|orange\s*money|virement\s*interne/i,
        compteDebit: "582100",
        compteCredit: "521100",
        intituleDebit: "Virements internes Mobile Money (Compte d'attente)",
        intituleCredit: "Banques",
        categorie: "Trésorerie Mobile",
        tauxTVA: 0,
        confiance: 0.95,
        description: "Opérations de liaison entre compte bancaire et compte marchand Mobile Money",
    },
    // Honoraires & Conseils
    {
        pattern: /avocat|notaire|expert|conseil|audit|consultant|cabinet|fiduciaire/i,
        compteDebit: "632400",
        compteCredit: "401100",
        intituleDebit: "Honoraires et conseils juridiques / comptables",
        intituleCredit: "Fournisseurs",
        categorie: "Prestations Intellectuelles",
        tauxTVA: 18,
        confiance: 0.92,
        description: "Honoraires de commissariat, juridique ou expertise comptable avec retenue BRS éventuelle",
    },
    // Loyer & Charges Locatives
    {
        pattern: /loyer|bail|sci\s+|immobili|syndic/i,
        compteDebit: "622100",
        compteCredit: "401100",
        intituleDebit: "Locations immobilières professionnelles",
        intituleCredit: "Fournisseurs",
        categorie: "Locatif",
        tauxTVA: 0, // Souvent retenue VLC / BRS
        confiance: 0.93,
        description: "Loyer des bureaux professionnels soumis à la retenue à la source (BRS)",
    },
    // Fournitures de Bureau & Informatique
    {
        pattern: /papeterie|bureau|informatique|serveur|dell|hp\s+|materiel\s*bureau/i,
        compteDebit: "604700",
        compteCredit: "401100",
        intituleDebit: "Achats d'études et de fournitures de bureau",
        intituleCredit: "Fournisseurs",
        categorie: "Fournitures",
        tauxTVA: 18,
        confiance: 0.89,
        description: "Petit matériel et consommables de bureau",
    },
];

export interface TransactionAnalysee {
    id: string;
    date: string;
    libelle: string;
    montant: number;
    type: "DEBIT" | "CREDIT";
    compteSuggere: string;
    intituleSuggere: string;
    contrepartie: string;
    intituleContrepartie: string;
    confiance: number;
    categorie: string;
    tvaEstimee: number;
    justification: string;
    statut: "A_VALIDER" | "VALIDE" | "MODIFIE";
}

export function predireImputation(libelle: string, montant: number, type: "DEBIT" | "CREDIT" = "DEBIT"): {
    compte: string;
    intitule: string;
    contrepartie: string;
    intituleContrepartie: string;
    confiance: number;
    categorie: string;
    tvaEstimee: number;
    justification: string;
} {
    for (const rule of OHADA_RULES) {
        if (rule.pattern.test(libelle)) {
            const tva = rule.tauxTVA ? Math.round((montant * rule.tauxTVA) / (100 + rule.tauxTVA)) : 0;
            return {
                compte: type === "DEBIT" ? rule.compteDebit : "411100",
                intitule: type === "DEBIT" ? rule.intituleDebit : "Clients locaux d'exploitation",
                contrepartie: type === "DEBIT" ? rule.compteCredit : "701100",
                intituleContrepartie: type === "DEBIT" ? rule.intituleCredit : "Ventes de marchandises",
                confiance: rule.confiance,
                categorie: rule.categorie,
                tvaEstimee: tva,
                justification: rule.description,
            };
        }
    }

    // Fallback par défaut
    if (type === "DEBIT") {
        return {
            compte: "401100",
            intitule: "Fournisseurs d'exploitation (À ventiler)",
            contrepartie: "521100",
            intituleContrepartie: "Banque locale",
            confiance: 0.65,
            categorie: "Divers Achats",
            tvaEstimee: Math.round((montant * 18) / 118),
            justification: "Règle générale fournisseur avec TVA déductible 18% par défaut",
        };
    } else {
        return {
            compte: "521100",
            intitule: "Banque locale",
            contrepartie: "411100",
            intituleContrepartie: "Clients (Règlement reçu)",
            confiance: 0.70,
            categorie: "Recettes Clients",
            tvaEstimee: 0,
            justification: "Encaissement client présumé sur compte d'exploitation",
        };
    }
}
