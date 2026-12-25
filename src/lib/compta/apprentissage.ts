// Imputation qui apprend : à partir des écritures validées du dossier, propose le compte de charge ou de produit
// pour un tiers et un libellé, avec un indice de confiance et la raison.
type Hist = { tiersIds: string[]; libelle: string; comptesGestion: string[] };
const mots = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((m) => m.length > 2 && !/^\d+$/.test(m) && !["facture", "fact", "achat", "vente", "reglement", "paiement", "les", "des", "pour", "sur"].includes(m));

export function historiqueDepuisEcritures(lignes: { ecritureId: string; compte: string; tiersId?: string | null }[], ecritures: { id: string; libelle: string }[]): Hist[] {
  const parE = new Map<string, { compte: string; tiersId?: string | null }[]>();
  for (const l of lignes) { const _l = parE.get(l.ecritureId); if (_l) _l.push(l); else parE.set(l.ecritureId, [l]); };
  return ecritures.map((e) => {
    const ls = parE.get(e.id) ?? [];
    return { libelle: e.libelle, tiersIds: [...new Set(ls.map((l) => l.tiersId).filter(Boolean))] as string[], comptesGestion: [...new Set(ls.filter((l) => /^[67]/.test(l.compte)).map((l) => l.compte))] };
  }).filter((h) => h.comptesGestion.length === 1);
}

export function suggererCompte(h: Hist[], q: { tiersId?: string | null; libelle?: string; classe?: "6" | "7" }): { compte: string; confiance: number; raison: string }[] {
  const scores = new Map<string, { s: number; raisons: Set<string> }>();
  const ajouter = (c: string, s: number, r: string) => { if (q.classe && !c.startsWith(q.classe)) return; const x = scores.get(c) ?? { s: 0, raisons: new Set() }; x.s += s; x.raisons.add(r); scores.set(c, x); };
  const mq = new Set(mots(q.libelle ?? ""));
  let nTiers = 0;
  for (const e of h) {
    const c = e.comptesGestion[0];
    if (q.tiersId && e.tiersIds.includes(q.tiersId)) { ajouter(c, 3, "déjà utilisé pour ce tiers"); nTiers++; }
    if (mq.size) { const communs = mots(e.libelle).filter((m) => mq.has(m)).length; if (communs) ajouter(c, communs / mq.size, "libellés semblables"); }
  }
  const total = [...scores.values()].reduce((a, x) => a + x.s, 0) || 1;
  return [...scores.entries()].sort((a, b) => b[1].s - a[1].s).slice(0, 3).map(([compte, x]) => ({ compte, confiance: Math.min(99, Math.round((x.s / total) * 100 * Math.min(1, (nTiers + 1) / 3 + 0.4))), raison: [...x.raisons].join(", ") }));
}
