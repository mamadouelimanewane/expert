/**
 * Parseur Universel de Relevés Bancaires Panafricains (UEMOA / CEMAC / MT940).
 * Supporte :
 *  - MT940 (SWIFT :61: / :86:)
 *  - Exports CSV CBAO Attijariwafa, SGBCI / SGBS, Ecobank, Coris Bank, Orabank
 *  - Détection automatique des colonnes et déduplication par empreinte unique.
 */

export type FormatBanqueDetecte =
    | "MT940_SWIFT"
    | "CBAO_SN"
    | "SGBCI_CI"
    | "ECOBANK_UEMOA"
    | "CORIS_BANK"
    | "CSV_GENERIQUE";

export interface LigneBancaireNormalisee {
    id: string;
    date: string; // YYYY-MM-DD
    libelle: string;
    montant: number; // positif
    type: "DEBIT" | "CREDIT";
    reference: string;
    empreinte: string;
    estDoublon: boolean;
}

export interface ResultatParsingReleve {
    formatDetecte: FormatBanqueDetecte;
    banqueLabel: string;
    devise: "XOF" | "XAF";
    lignes: LigneBancaireNormalisee[];
    lignesUniques: LigneBancaireNormalisee[];
    nbDoublons: number;
    totalDebits: number;
    totalCredits: number;
}

const LABELS_BANQUE: Record<FormatBanqueDetecte, string> = {
    MT940_SWIFT: "SWIFT MT940 (Standard Interbancaire)",
    CBAO_SN: "CBAO Groupe Attijariwafa Bank (Sénégal)",
    SGBCI_CI: "Société Générale Côte d'Ivoire / SGBS",
    ECOBANK_UEMOA: "Ecobank Transnational (Zone UEMOA)",
    CORIS_BANK: "Coris Bank International",
    CSV_GENERIQUE: "Relevé CSV Standardisé",
};

function normaliserMontant(raw: string): number {
    if (!raw) return 0;
    let cleaned = raw.replace(/[^\d.,-]/g, "").trim();
    if (!cleaned) return 0;
    // Si virgule décimale suivie de 2 chiffres en fin de chaîne : 125 000,50
    if (/,\d{1,2}$/.test(cleaned)) {
        cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
        cleaned = cleaned.replace(/,/g, "");
    }
    const val = Math.abs(parseFloat(cleaned));
    return Number.isFinite(val) ? Math.round(val) : 0;
}

function normaliserDate(raw: string): string {
    const s = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // DD/MM/YYYY ou DD-MM-YYYY
    const m = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    // YYMMDD (MT940)
    const mt = s.match(/^(\d{2})(\d{2})(\d{2})$/);
    if (mt) return `20${mt[1]}-${mt[2]}-${mt[3]}`;
    return new Date().toISOString().slice(0, 10);
}

function calculerEmpreinte(date: string, libelle: string, montant: number, type: "DEBIT" | "CREDIT"): string {
    const normLib = libelle.toUpperCase().replace(/\s+/g, " ").trim().slice(0, 48);
    return `${date}|${type}|${montant}|${normLib}`;
}

export function detecterFormatReleve(contenu: string): FormatBanqueDetecte {
    const up = contenu.toUpperCase();
    if (up.includes(":61:") && (up.includes(":86:") || up.includes(":20:"))) {
        return "MT940_SWIFT";
    }
    if (up.includes("CBAO") || up.includes("ATTIJARI")) return "CBAO_SN";
    if (up.includes("SGBCI") || up.includes("SOCIETE GENERALE") || up.includes("SGBS")) return "SGBCI_CI";
    if (up.includes("ECOBANK") || up.includes("OMNIPLUS")) return "ECOBANK_UEMOA";
    if (up.includes("CORIS")) return "CORIS_BANK";
    return "CSV_GENERIQUE";
}

function parserMT940(contenu: string): Omit<LigneBancaireNormalisee, "empreinte" | "estDoublon">[] {
    const lignes: Omit<LigneBancaireNormalisee, "empreinte" | "estDoublon">[] = [];
    const lines = contenu.split(/\r?\n/);
    let courant: { date: string; type: "DEBIT" | "CREDIT"; montant: number; ref: string; libelle: string } | null = null;

    for (const raw of lines) {
        const line = raw.trim();
        if (line.startsWith(":61:")) {
            if (courant) {
                lignes.push({
                    id: `mt-${lignes.length + 1}`,
                    date: courant.date,
                    libelle: courant.libelle || "Opération SWIFT MT940",
                    montant: courant.montant,
                    type: courant.type,
                    reference: courant.ref,
                });
            }
            const body = line.slice(4);
            // :61:2603240324D485000,00NTRFREF001
            const match = body.match(/^(\d{6})(?:\d{4})?(R?[CD])([0-9.,]+)([A-Z]{4})(.*)$/i);
            if (match) {
                const date = normaliserDate(match[1]);
                const sens = match[2].toUpperCase().endsWith("C") ? "CREDIT" : "DEBIT";
                const montant = normaliserMontant(match[3]);
                const ref = (match[5] || match[4]).trim().slice(0, 24);
                courant = { date, type: sens, montant, ref, libelle: "" };
            }
        } else if (line.startsWith(":86:") && courant) {
            courant.libelle = line.slice(4).trim();
        } else if (courant && !line.startsWith(":") && courant.libelle) {
            courant.libelle += " " + line;
        }
    }

    if (courant) {
        lignes.push({
            id: `mt-${lignes.length + 1}`,
            date: courant.date,
            libelle: courant.libelle || "Opération SWIFT MT940",
            montant: courant.montant,
            type: courant.type,
            reference: courant.ref,
        });
    }
    return lignes;
}

function parserCSV(contenu: string): Omit<LigneBancaireNormalisee, "empreinte" | "estDoublon">[] {
    const rows = contenu
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter((r) => r.length > 0 && !r.startsWith("#"));

    if (rows.length === 0) return [];

    // Détection séparateur ; ou , ou \t
    const sample = rows.slice(0, 5).join("\n");
    const sep = (sample.match(/;/g)?.length || 0) >= (sample.match(/,/g)?.length || 0) ? ";" : ",";

    const splitRow = (r: string) => r.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
    const firstCols = splitRow(rows[0]).map((c) => c.toLowerCase());

    // Vérifier si la 1ère ligne est un en-tête
    const hasHeader = firstCols.some((c) => /date|libell|montant|debit|credit|reference|label/.test(c));
    const startIdx = hasHeader ? 1 : 0;

    let idxDate = firstCols.findIndex((c) => /date/.test(c));
    let idxLib = firstCols.findIndex((c) => /libell|label|motif|description/.test(c));
    const idxDebit = firstCols.findIndex((c) => /debit|débit|sortie/.test(c));
    const idxCredit = firstCols.findIndex((c) => /credit|crédit|entree|entrée/.test(c));
    const idxMontant = firstCols.findIndex((c) => /montant|amount/.test(c));
    const idxRef = firstCols.findIndex((c) => /ref|réf/.test(c));

    if (!hasHeader || idxDate === -1) idxDate = 0;
    if (!hasHeader || idxLib === -1) idxLib = 1;

    const result: Omit<LigneBancaireNormalisee, "empreinte" | "estDoublon">[] = [];
    for (let i = startIdx; i < rows.length; i++) {
        const cols = splitRow(rows[i]);
        if (cols.length < 3) continue;

        const rawDate = cols[idxDate] || "";
        if (!/\d{2,4}/.test(rawDate)) continue;
        const date = normaliserDate(rawDate);
        const libelle = cols[idxLib] || "Opération bancaire";
        const reference = idxRef >= 0 ? cols[idxRef] || `REF-${i}` : `REF-${i}`;

        let montant = 0;
        let type: "DEBIT" | "CREDIT" = "DEBIT";

        if (idxDebit >= 0 && idxCredit >= 0) {
            const dVal = normaliserMontant(cols[idxDebit] || "");
            const cVal = normaliserMontant(cols[idxCredit] || "");
            if (cVal > 0) {
                montant = cVal;
                type = "CREDIT";
            } else {
                montant = dVal;
                type = "DEBIT";
            }
        } else {
            const mIdx = idxMontant >= 0 ? idxMontant : 2;
            const rawAmt = cols[mIdx] || "";
            montant = normaliserMontant(rawAmt);
            type = rawAmt.includes("-") ? "DEBIT" : "CREDIT";
        }

        if (montant > 0) {
            result.push({
                id: `csv-${i}`,
                date,
                libelle,
                montant,
                type,
                reference,
            });
        }
    }
    return result;
}

export function analyserReleveBancaire(
    contenu: string,
    empreintesExistantes: Set<string> = new Set()
): ResultatParsingReleve {
    const formatDetecte = detecterFormatReleve(contenu);
    const devise: "XOF" | "XAF" = /\bXAF\b|\bFCFA CEMAC\b/i.test(contenu) ? "XAF" : "XOF";

    const brutes = formatDetecte === "MT940_SWIFT" ? parserMT940(contenu) : parserCSV(contenu);
    const vues = new Set<string>(empreintesExistantes);

    const lignes: LigneBancaireNormalisee[] = brutes.map((b) => {
        const empreinte = calculerEmpreinte(b.date, b.libelle, b.montant, b.type);
        const estDoublon = vues.has(empreinte);
        vues.add(empreinte);
        return {
            ...b,
            empreinte,
            estDoublon,
        };
    });

    const lignesUniques = lignes.filter((l) => !l.estDoublon);
    const totalDebits = lignesUniques.filter((l) => l.type === "DEBIT").reduce((s, l) => s + l.montant, 0);
    const totalCredits = lignesUniques.filter((l) => l.type === "CREDIT").reduce((s, l) => s + l.montant, 0);

    return {
        formatDetecte,
        banqueLabel: LABELS_BANQUE[formatDetecte],
        devise,
        lignes,
        lignesUniques,
        nbDoublons: lignes.length - lignesUniques.length,
        totalDebits,
        totalCredits,
    };
}

export const EXEMPLES_RELEVES: Record<"CBAO" | "SGBCI" | "ECOBANK" | "MT940", string> = {
    CBAO: `# RELEVE CBAO ATTIJARIWAFA BANK SENEGAL - COMPTE XOF
Date;Libelle;Reference;Debit;Credit
24/03/2026;PRLV SENELEC FACTURE 481920 DAKAR;CBAO-9910;485000;0
23/03/2026;VIREMENT WAVE RECOUVREMENT SAHEL SARL;CBAO-9911;0;2750000
23/03/2026;VIREMENT WAVE RECOUVREMENT SAHEL SARL;CBAO-9911;0;2750000
22/03/2026;CARBURANT TOTAL ENERGIES FLOTTE PRO;CBAO-9912;142000;0
21/03/2026;FACTURE FIBRE SONATEL ORANGE BUSINESS;CBAO-9913;88500;0
20/03/2026;FRAIS TENUE DE COMPTE MENSUEL CBAO;CBAO-9914;18500;0`,

    SGBCI: `# EXTRAIT SGBCI SOCIETE GENERALE COTE D'IVOIRE
Date;Libelle;Reference;Debit;Credit
25/03/2026;FACTURE CIE ELECTRICITE PLATEAU ABIDJAN;SG-4401;612000;0
24/03/2026;VIR CLIENT COMPTOIR CACAO ABIDJAN;SG-4402;0;4200000
22/03/2026;HONORAIRES AUDIT LEGAL CABINET EXPERT;SG-4403;950000;0
21/03/2026;LOYER BUREAUX SCI LAGUNES TREICHVILLE;SG-4404;1400000;0`,

    ECOBANK: `# ECOBANK OMNIPLUS UEMOA STATEMENT (XOF)
Date;Libelle;Reference;Debit;Credit
25/03/2026;RECHARGEMENT COMPTE MARCHAND WAVE;ECO-710;1500000;0
24/03/2026;REGLEMENT FACTURE CLIENT DISTRIB SAHEL;ECO-711;0;3850000
22/03/2026;ACHAT FOURNITURES PAPETERIE CENTRALE;ECO-712;96400;0`,

    MT940: `:20:STMT20260325
:25:SN01201001002345678901
:60F:C260320XOF42500000,00
:61:2603240324D485000,00NTRFSENELEC4819
:86:PRLV SENELEC ELECTRICITE SIEGE DAKAR
:61:2603230323C2750000,00NTRFWAVEMARCHAND
:86:VIREMENT WAVE BUSINESS RECOUVREMENT CLIENT
:61:2603220322D750000,00NTRFHONOAVOCAT
:86:HONORAIRES CONSEIL JURIDIQUE CABINET NDIAYE
:62F:C260325XOF44015000,00`,
};
