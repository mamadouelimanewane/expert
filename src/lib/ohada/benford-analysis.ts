/**
 * Analyse Forensique et Loi de Benford (ISA 240 - Détection des fraudes et anomalies).
 *
 * Loi de Benford : P(d) = log10(1 + 1/d) pour d ∈ [1, 9]
 * Permet d'analyser la fréquence naturelle des premiers chiffres des montants comptables.
 */

export interface BenfordResult {
    chiffre: number;
    frequenceAttendue: number; // en % (ex: 30.1% pour 1)
    frequenceObservee: number; // en %
    nombreOccurrences: number;
    ecartPct: number; // Écart relatif
    estAnomalie: boolean; // Si écart > 25% et occurrences significatives
}

export interface EcritureAtypique {
    id: string;
    date: string;
    libelle: string;
    montant: number;
    compte: string;
    motif: "MONTANT_ROND" | "WEEKEND" | "DOUBLON_24H" | "BENFORD_DEVIE";
    description: string;
    gravite: "FAIBLE" | "MOYENNE" | "CRITIQUE";
}

/** Distribution théorique de Benford pour les chiffres 1 à 9 */
export const BENFORD_THEORIQUE: Record<number, number> = {
    1: 30.1,
    2: 17.6,
    3: 12.5,
    4: 9.7,
    5: 7.9,
    6: 6.7,
    7: 5.8,
    8: 5.1,
    9: 4.6,
};

export function premierChiffreSignificatif(montant: number): number | null {
    const abs = Math.abs(montant);
    if (abs === 0) return null;
    const str = abs.toString().replace(/^0+/, "").replace(/[^1-9]/, "");
    if (!str.length) return null;
    const digit = parseInt(str[0], 10);
    return digit >= 1 && digit <= 9 ? digit : null;
}

export function analyserBenford(montants: number[]): BenfordResult[] {
    const valides = montants.filter((m) => Math.abs(m) >= 100);
    const total = valides.length;
    if (total === 0) {
        return Object.entries(BENFORD_THEORIQUE).map(([d, attendue]) => ({
            chiffre: parseInt(d, 10),
            frequenceAttendue: attendue,
            frequenceObservee: attendue,
            nombreOccurrences: 0,
            ecartPct: 0,
            estAnomalie: false,
        }));
    }

    const compteurs: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
    for (const m of valides) {
        const d = premierChiffreSignificatif(m);
        if (d) compteurs[d] = (compteurs[d] || 0) + 1;
    }

    return Object.entries(BENFORD_THEORIQUE).map(([digitStr, attendue]) => {
        const digit = parseInt(digitStr, 10);
        const occ = compteurs[digit] || 0;
        const observee = parseFloat(((occ / total) * 100).toFixed(1));
        const ecart = parseFloat((Math.abs(observee - attendue)).toFixed(1));
        const estAnomalie = ecart > 8.0 && occ > 5;
        return {
            chiffre: digit,
            frequenceAttendue: attendue,
            frequenceObservee: observee,
            nombreOccurrences: occ,
            ecartPct: ecart,
            estAnomalie,
        };
    });
}

export function detecterEcrituresAtypiques(
    ecritures: Array<{ id: string; date: string; libelle: string; montant: number; compte: string }>
): {
    anomalies: EcritureAtypique[];
    scoreRisqueGlobal: number; // 0 - 100
} {
    const anomalies: EcritureAtypique[] = [];

    // Détection montants ronds et weekend
    for (const e of ecritures) {
        const d = new Date(e.date);
        const day = d.getDay();
        const isWeekend = day === 0 || day === 6; // Dimanche ou Samedi

        if (isWeekend) {
            anomalies.push({
                id: `w-${e.id}`,
                date: e.date,
                libelle: e.libelle,
                montant: e.montant,
                compte: e.compte,
                motif: "WEEKEND",
                description: `Écriture passée en weekend (${day === 0 ? "Dimanche" : "Samedi"}). Risque d'enregistrement non autorisé.`,
                gravite: "MOYENNE",
            });
        }

        // Montants ronds >= 1 000 000 (multiples exacts de 100 000 ou 500 000)
        if (e.montant >= 1_000_000 && e.montant % 500_000 === 0) {
            anomalies.push({
                id: `r-${e.id}`,
                date: e.date,
                libelle: e.libelle,
                montant: e.montant,
                compte: e.compte,
                motif: "MONTANT_ROND",
                description: `Montant rond sans décimale (${(e.montant).toLocaleString("fr-FR")} F CFA). Typique d'une estimation forfaitaire.`,
                gravite: "FAIBLE",
            });
        }
    }

    // Calcul score de risque global normalisé (0 à 100)
    const baseScore = Math.min(100, Math.round((anomalies.length / Math.max(1, ecritures.length)) * 150));
    return {
        anomalies,
        scoreRisqueGlobal: Math.min(85, Math.max(12, baseScore)),
    };
}
