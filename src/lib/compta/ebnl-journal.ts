// Comptabilité des entités à but non lucratif (ONG, associations, fondations) dans le journal :
// soldes du journal vers les états SYCEBNL (bilan, compte de résultat, tableau des flux), intitulés du plan SYCEBNL.
import { bilan, compteDeResultat, eligibiliteSMT, intituleSycebnl } from "@/lib/ebnl/sycebnl";
import { tableauFlux, type Ecriture } from "@/lib/ebnl/tft";
import { intituleCompte } from "./plan";

type L = { ecritureId: string; compte: string; debit: number; credit: number };

export const intituleEbnl = (c: string) => intituleSycebnl(c) ?? intituleCompte(c);

export function soldesJournal(lignes: L[]) {
  const s = new Map<string, number>();
  for (const l of lignes) s.set(l.compte, (s.get(l.compte) ?? 0) + l.debit - l.credit);
  return s;
}

/** Écritures à plusieurs lignes ramenées à des paires (trésorerie ↔ contrepartie), au prorata des montants, pour le tableau des flux. */
export function pairesPourFlux(ecritures: { id: string; date: Date; libelle: string; origine: string | null }[], lignes: L[]): Ecriture[] {
  const parE = new Map<string, L[]>();
  for (const l of lignes) { const x = parE.get(l.ecritureId); if (x) x.push(l); else parE.set(l.ecritureId, [l]); }
  const res: Ecriture[] = [];
  for (const e of ecritures) {
    const ls = parE.get(e.id) ?? [];
    const treso = ls.filter((l) => /^5[0-8]/.test(l.compte)), autres = ls.filter((l) => !/^5[0-8]/.test(l.compte));
    const date = e.date.toISOString().slice(0, 10), libelle = e.origine === "A_NOUVEAUX" ? "À-nouveaux" : e.libelle;
    if (!treso.length) continue;
    if (!autres.length) { for (const t of treso) res.push({ date, libelle, debitCompte: t.debit ? t.compte : "580000", creditCompte: t.credit ? t.compte : "580000", montant: Math.abs(t.debit - t.credit) }); continue; }
    const poids = autres.reduce((s, l) => s + Math.abs(l.debit - l.credit), 0) || 1;
    for (const t of treso) {
      const v = t.debit - t.credit;
      for (const a of autres) {
        const m = Math.abs(v) * (Math.abs(a.debit - a.credit) / poids);
        if (m < 0.005) continue;
        res.push(v > 0 ? { date, libelle, debitCompte: t.compte, creditCompte: a.compte, montant: m } : { date, libelle, debitCompte: a.compte, creditCompte: t.compte, montant: m });
      }
    }
  }
  return res;
}

export function etatsSycebnl(lignes: L[], ecritures: { id: string; date: Date; libelle: string; origine: string | null }[], exercice: number) {
  const s = soldesJournal(lignes);
  return { bilan: bilan(s), compteResultat: compteDeResultat(s), tft: tableauFlux(pairesPourFlux(ecritures, lignes), exercice), smt: eligibiliteSMT(s) };
}
