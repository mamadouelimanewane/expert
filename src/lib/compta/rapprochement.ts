// Rapprochement bancaire entre relevés importés et lignes du journal sur un compte 52x.
// Règle : même montant, même sens (entrée banque = débit du 52x), dates à 7 jours au plus ;
// à égalité, la date la plus proche puis le libellé le plus ressemblant l'emportent.
export type LigneReleve = { id: string; date: Date; libelle: string; montant: number; sens: string };
export type LigneBanqueJournal = { id: string; date: Date; libelle: string; debit: number; credit: number };

const mots = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((m) => m.length > 2));
export function ressemblance(a: string, b: string) {
  const x = mots(a), y = mots(b);
  if (!x.size || !y.size) return 0;
  let c = 0; for (const m of x) if (y.has(m)) c++;
  return c / Math.min(x.size, y.size);
}

export function proposerRapprochements(releves: LigneReleve[], journal: LigneBanqueJournal[], toleranceJours = 7): { ligneReleveId: string; ligneEcritureId: string; ecartJours: number }[] {
  const libres = new Set(journal.map((j) => j.id));
  const res: { ligneReleveId: string; ligneEcritureId: string; ecartJours: number }[] = [];
  for (const r of [...releves].sort((a, b) => a.date.getTime() - b.date.getTime())) {
    const cents = Math.round(r.montant * 100);
    const cand = journal.filter((j) => libres.has(j.id) && Math.round((r.sens === "IN" ? j.debit : j.credit) * 100) === cents && Math.round(((r.sens === "IN" ? j.credit : j.debit)) * 100) === 0)
      .map((j) => ({ j, ecart: Math.abs(j.date.getTime() - r.date.getTime()) / 86_400_000, sim: ressemblance(r.libelle, j.libelle) }))
      .filter((c) => c.ecart <= toleranceJours)
      .sort((a, b) => a.ecart - b.ecart || b.sim - a.sim);
    if (cand[0]) { libres.delete(cand[0].j.id); res.push({ ligneReleveId: r.id, ligneEcritureId: cand[0].j.id, ecartJours: Math.round(cand[0].ecart) }); }
  }
  return res;
}

/** État de rapprochement : solde du compte au journal ↔ solde des mouvements du relevé, et ce qui les sépare. */
export function etatRapprochement(releves: LigneReleve[], journal: LigneBanqueJournal[], rapprochesReleve: Set<string>, rapprochesJournal: Set<string>) {
  const soldeJournal = journal.reduce((s, j) => s + j.debit - j.credit, 0);
  const soldeReleve = releves.reduce((s, r) => s + (r.sens === "IN" ? r.montant : -r.montant), 0);
  const nonPointesJournal = journal.filter((j) => !rapprochesJournal.has(j.id));
  const nonPointesReleve = releves.filter((r) => !rapprochesReleve.has(r.id));
  const ecartExplique = nonPointesJournal.reduce((s, j) => s + j.debit - j.credit, 0) - nonPointesReleve.reduce((s, r) => s + (r.sens === "IN" ? r.montant : -r.montant), 0);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { soldeJournal: r2(soldeJournal), soldeReleve: r2(soldeReleve), ecart: r2(soldeJournal - soldeReleve), ecartExplique: r2(ecartExplique), justifie: r2(soldeJournal - soldeReleve - ecartExplique) === 0, nonPointesJournal, nonPointesReleve };
}
