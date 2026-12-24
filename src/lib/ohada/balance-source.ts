import prisma from "@/lib/prisma";
import type { CompteBalance } from "./types";
import { balanceDepuisJournal } from "./balance-from-journal";
import { intituleCompte } from "@/lib/compta/plan";

/**
 * Source de la balance d'un dossier pour une période.
 *
 * Deux origines possibles, dans cet ordre de priorité :
 *  1. une balance générale importée (CSV/Excel) pour (client, période) —
 *     c'est le document que le cabinet reçoit le plus souvent ;
 *  2. sinon, les écritures validées du journal comptable (/comptabilite/journal) ;
 *  3. sinon, l'agrégation des écritures de la tenue simplifiée déversées en production.
 *
 * Les quatre routes d'états financiers (bilan, résultat, TFT, liasse) passent
 * par ici : elles décrivent la même origine dans `source`, ce qui évite qu'un
 * bilan vienne de la balance importée et le résultat du journal.
 */
export type SourceBalance =
    | { type: "BALANCE_IMPORTEE"; lignes: number; fichier: string | null; importeeLe: Date; equilibree: boolean }
    | { type: "JOURNAL_COMPTABLE"; exercice: number; ecritures: number; lignes: number }
    | { type: "JOURNAL"; ecritures: number };

/** Balance tirée du journal comptable professionnel : lignes validées de l'exercice, jusqu'au mois demandé. */
export async function balanceJournalComptable(clientId: string, periode: string): Promise<{ balance: CompteBalance[]; ecritures: number; lignes: number; exercice: number } | null> {
    const annee = Number(periode.slice(0, 4));
    if (!annee) return null;
    const fin = /^\d{4}-\d{2}$/.test(periode) ? new Date(Date.UTC(annee, Number(periode.slice(5, 7)), 1)) : null;
    // Exercice décalé : celui qui contient le dernier jour de la période.
    const repere = fin ? new Date(fin.getTime() - 86_400_000) : new Date(Date.UTC(annee, 11, 31));
    const defini = await prisma.exerciceComptable.findFirst({ where: { clientId, debut: { lte: repere }, fin: { gte: repere } }, select: { code: true } });
    const exercice = defini?.code ?? annee;
    const lignes = await prisma.ligneEcriture.findMany({
        where: { clientId, exercice, validee: true, ...(fin ? { date: { lt: fin } } : {}) },
        select: { compte: true, debit: true, credit: true, ecritureId: true },
        take: 200000,
    });
    if (!lignes.length) return null;
    const m = new Map<string, CompteBalance>();
    for (const l of lignes) {
        const c = m.get(l.compte) ?? { numero: l.compte, intitule: intituleCompte(l.compte) || l.compte, debit: 0, credit: 0 };
        c.debit += l.debit; c.credit += l.credit;
        m.set(l.compte, c);
    }
    const balance = [...m.values()].map((c) => ({ ...c, debit: Math.round(c.debit * 100) / 100, credit: Math.round(c.credit * 100) / 100 })).sort((a, b) => a.numero.localeCompare(b.numero));
    return { balance, ecritures: new Set(lignes.map((l) => l.ecritureId)).size, lignes: lignes.length, exercice };
}

const SELECTION = {
    debitCompte: true,
    debitIntitule: true,
    creditCompte: true,
    creditIntitule: true,
    montant: true,
} as const;

export async function obtenirBalance(
    clientId: string | null,
    periode: string | null
): Promise<{ balance: CompteBalance[]; source: SourceBalance }> {
    if (clientId && periode) {
        const importee = await prisma.balanceImportee.findUnique({
            where: { clientId_periode: { clientId, periode } },
            select: { lignes: true, nbLignes: true, fichier: true, createdAt: true, equilibree: true },
        });
        if (importee) {
            return {
                balance: importee.lignes as unknown as CompteBalance[],
                source: {
                    type: "BALANCE_IMPORTEE",
                    lignes: importee.nbLignes,
                    fichier: importee.fichier,
                    importeeLe: importee.createdAt,
                    equilibree: importee.equilibree,
                },
            };
        }
    }
    // Ensuite : le journal comptable professionnel (écritures validées).
    if (clientId && periode) {
        const jc = await balanceJournalComptable(clientId, periode);
        if (jc) return { balance: jc.balance, source: { type: "JOURNAL_COMPTABLE", exercice: jc.exercice, ecritures: jc.ecritures, lignes: jc.lignes } };
    }
    // Sans période : toutes les écritures déversées (comportement historique
    // des routes bilan / résultat / liasse).
    const ecritures = await prisma.tpeJournal.findMany({
        where: {
            status: "EXPORTED",
            source: { not: "WHATSAPP_TEST" },
            ...(periode ? { periode } : {}),
            ...(clientId ? { clientId } : {}),
        },
        select: SELECTION,
    });
    return { balance: balanceDepuisJournal(ecritures), source: { type: "JOURNAL", ecritures: ecritures.length } };
}
