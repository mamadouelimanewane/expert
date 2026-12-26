// Éditions légales du journal (écritures validées uniquement) : journaux, journal centralisateur,
// grand livre, balance générale à six colonnes et balance auxiliaire des tiers.
import { intituleCompte } from "./plan";

export type EcritureEd = { id: string; journal: string; numero: number | null; date: Date; piece: string | null; libelle: string; origine: string | null };
export type LigneEd = { ecritureId: string; compte: string; libelle: string; debit: number; credit: number; date: Date; tiersId?: string | null; lettrage?: string | null };
const r2 = (n: number) => Math.round(n * 100) / 100;

export function editionJournaux(ecritures: EcritureEd[], lignes: LigneEd[], journal?: string | null) {
  const parEcriture = new Map<string, LigneEd[]>();
  for (const l of lignes) { const _l = parEcriture.get(l.ecritureId); if (_l) _l.push(l); else parEcriture.set(l.ecritureId, [l]); };
  const choisies = ecritures.filter((e) => !journal || e.journal === journal).sort((a, b) => a.journal.localeCompare(b.journal) || (a.numero ?? 0) - (b.numero ?? 0));
  const journaux = new Map<string, { journal: string; ecritures: (EcritureEd & { lignes: LigneEd[] })[]; debit: number; credit: number }>();
  for (const e of choisies) {
    const j = journaux.get(e.journal) ?? { journal: e.journal, ecritures: [], debit: 0, credit: 0 };
    const ls = parEcriture.get(e.id) ?? [];
    j.ecritures.push({ ...e, lignes: ls });
    j.debit += ls.reduce((s, l) => s + l.debit, 0); j.credit += ls.reduce((s, l) => s + l.credit, 0);
    journaux.set(e.journal, j);
  }
  return [...journaux.values()].map((j) => ({ ...j, debit: r2(j.debit), credit: r2(j.credit) }));
}

/** Journal centralisateur : totaux par journal et par mois. */
export function centralisateur(ecritures: EcritureEd[], lignes: LigneEd[]) {
  const jDe = new Map(ecritures.map((e) => [e.id, e.journal]));
  const m = new Map<string, { journal: string; mois: string; debit: number; credit: number }>();
  for (const l of lignes) {
    const j = jDe.get(l.ecritureId); if (!j) continue;
    const mois = l.date.toISOString().slice(0, 7), k = `${j}|${mois}`;
    const x = m.get(k) ?? { journal: j, mois, debit: 0, credit: 0 };
    x.debit += l.debit; x.credit += l.credit; m.set(k, x);
  }
  return [...m.values()].map((x) => ({ ...x, debit: r2(x.debit), credit: r2(x.credit) })).sort((a, b) => a.journal.localeCompare(b.journal) || a.mois.localeCompare(b.mois));
}

export function grandLivre(ecritures: EcritureEd[], lignes: LigneEd[]) {
  const eDe = new Map(ecritures.map((e) => [e.id, e]));
  const comptes = new Map<string, LigneEd[]>();
  for (const l of lignes) { const _l = comptes.get(l.compte); if (_l) _l.push(l); else comptes.set(l.compte, [l]); };
  return [...comptes.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([compte, ls]) => {
    let solde = 0;
    const mouvements = ls.sort((a, b) => a.date.getTime() - b.date.getTime()).map((l) => { solde += l.debit - l.credit; const e = eDe.get(l.ecritureId); return { date: l.date, journal: e?.journal ?? "", numero: e?.numero ?? null, piece: e?.piece ?? null, libelle: l.libelle, debit: l.debit, credit: l.credit, lettrage: l.lettrage ?? null, solde: r2(solde) }; });
    return { compte, intitule: intituleCompte(compte), mouvements, debit: r2(ls.reduce((s, l) => s + l.debit, 0)), credit: r2(ls.reduce((s, l) => s + l.credit, 0)), solde: r2(solde) };
  });
}

/** Balance à six colonnes : soldes d'ouverture (à-nouveaux), mouvements de l'exercice, soldes de clôture ; sous-totaux par classe. */
export function balanceSixColonnes(ecritures: EcritureEd[], lignes: LigneEd[]) {
  const an = new Set(ecritures.filter((e) => e.origine === "A_NOUVEAUX").map((e) => e.id));
  const m = new Map<string, { ouvD: number; ouvC: number; mvtD: number; mvtC: number }>();
  for (const l of lignes) {
    const x = m.get(l.compte) ?? { ouvD: 0, ouvC: 0, mvtD: 0, mvtC: 0 };
    if (an.has(l.ecritureId)) { x.ouvD += l.debit; x.ouvC += l.credit; } else { x.mvtD += l.debit; x.mvtC += l.credit; }
    m.set(l.compte, x);
  }
  const ligne = (compte: string, x: { ouvD: number; ouvC: number; mvtD: number; mvtC: number }) => {
    const ouv = x.ouvD - x.ouvC, fin = ouv + x.mvtD - x.mvtC;
    return { compte, intitule: intituleCompte(compte), ouvertureDebit: r2(Math.max(0, ouv)), ouvertureCredit: r2(Math.max(0, -ouv)), mouvementDebit: r2(x.mvtD), mouvementCredit: r2(x.mvtC), soldeDebit: r2(Math.max(0, fin)), soldeCredit: r2(Math.max(0, -fin)) };
  };
  const lignesB = [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([c, x]) => ligne(c, x));
  const somme = (ls: ReturnType<typeof ligne>[]) => ({ ouvertureDebit: r2(ls.reduce((s, l) => s + l.ouvertureDebit, 0)), ouvertureCredit: r2(ls.reduce((s, l) => s + l.ouvertureCredit, 0)), mouvementDebit: r2(ls.reduce((s, l) => s + l.mouvementDebit, 0)), mouvementCredit: r2(ls.reduce((s, l) => s + l.mouvementCredit, 0)), soldeDebit: r2(ls.reduce((s, l) => s + l.soldeDebit, 0)), soldeCredit: r2(ls.reduce((s, l) => s + l.soldeCredit, 0)) });
  const classes = [...new Set(lignesB.map((l) => l.compte[0]))].map((c) => ({ classe: c, lignes: lignesB.filter((l) => l.compte[0] === c), total: somme(lignesB.filter((l) => l.compte[0] === c)) }));
  return { classes, total: somme(lignesB) };
}

export function balanceAuxiliaire(lignes: LigneEd[], tiers: { id: string; code: string; nom: string; compteCollectif: string; type: string }[]) {
  return tiers.map((t) => {
    const ls = lignes.filter((l) => l.tiersId === t.id);
    const d = ls.reduce((s, l) => s + l.debit, 0), c = ls.reduce((s, l) => s + l.credit, 0);
    return { ...t, debit: r2(d), credit: r2(c), soldeDebit: r2(Math.max(0, d - c)), soldeCredit: r2(Math.max(0, c - d)) };
  }).filter((t) => t.debit || t.credit);
}

// ───────────── Éditions complémentaires ─────────────

export type TiersEd = { id: string; code: string; nom: string; compteCollectif: string; type: string };

/** Grand livre des tiers : mouvements de chaque compte de tiers, solde progressif et lettrage. */
export function grandLivreTiers(ecritures: EcritureEd[], lignes: LigneEd[], tiers: TiersEd[]) {
  const eDe = new Map(ecritures.map((e) => [e.id, e]));
  const parTiers = new Map<string, LigneEd[]>();
  for (const l of lignes) if (l.tiersId) { const t = parTiers.get(l.tiersId); if (t) t.push(l); else parTiers.set(l.tiersId, [l]); }
  return tiers.filter((t) => parTiers.has(t.id)).map((t) => {
    let solde = 0;
    const ls = parTiers.get(t.id)!.sort((a, b) => a.date.getTime() - b.date.getTime());
    const mouvements = ls.map((l) => { solde += l.debit - l.credit; const e = eDe.get(l.ecritureId); return { date: l.date, journal: e?.journal ?? "", numero: e?.numero ?? null, piece: e?.piece ?? null, libelle: l.libelle, compte: l.compte, debit: l.debit, credit: l.credit, solde: r2(solde), lettrage: l.lettrage ?? null }; });
    return { ...t, mouvements, debit: r2(ls.reduce((s, l) => s + l.debit, 0)), credit: r2(ls.reduce((s, l) => s + l.credit, 0)), solde: r2(solde) };
  });
}

export const TRANCHES_ECHEANCIER = ["Échu", "0 à 30 jours", "31 à 60 jours", "61 à 90 jours", "Plus de 90 jours", "Sans échéance"] as const;

/**
 * Échéancier des règlements : lignes de tiers non lettrées, classées par date d'échéance par rapport à l'arrêté.
 * Clients : montants à encaisser ; fournisseurs : montants à payer (positifs).
 */
export function echeancier(lignes: (LigneEd & { echeance?: Date | null })[], tiers: TiersEd[], arrete: Date, type: "CLIENT" | "FOURNISSEUR") {
  const choisis = new Map(tiers.filter((t) => (type === "CLIENT" ? t.compteCollectif.startsWith("41") : t.compteCollectif.startsWith("40"))).map((t) => [t.id, t]));
  const signe = type === "CLIENT" ? 1 : -1;
  const out: { tiers: string; code: string; date: Date; echeance: Date | null; piece: string; libelle: string; montant: number; tranche: (typeof TRANCHES_ECHEANCIER)[number] }[] = [];
  for (const l of lignes) {
    if (!l.tiersId || l.lettrage || !choisis.has(l.tiersId)) continue;
    const montant = r2(signe * (l.debit - l.credit));
    if (!montant) continue;
    let tranche: (typeof TRANCHES_ECHEANCIER)[number] = "Sans échéance";
    if (l.echeance) {
      const j = Math.floor((l.echeance.getTime() - arrete.getTime()) / 86_400_000);
      tranche = j < 0 ? "Échu" : j <= 30 ? "0 à 30 jours" : j <= 60 ? "31 à 60 jours" : j <= 90 ? "61 à 90 jours" : "Plus de 90 jours";
    }
    const t = choisis.get(l.tiersId)!;
    out.push({ tiers: t.nom, code: t.code, date: l.date, echeance: l.echeance ?? null, piece: "", libelle: l.libelle, montant, tranche });
  }
  out.sort((a, b) => (a.echeance?.getTime() ?? Infinity) - (b.echeance?.getTime() ?? Infinity));
  const totaux = TRANCHES_ECHEANCIER.map((t) => r2(out.filter((x) => x.tranche === t).reduce((s, x) => s + x.montant, 0)));
  return { lignes: out, tranches: [...TRANCHES_ECHEANCIER], totaux, total: r2(totaux.reduce((s, x) => s + x, 0)) };
}

export type SectionEd = { id: string; axe: string; code: string; libelle: string };

/** Balance analytique : charges et produits ventilés par section (clé de ventilation en pourcentage de chaque ligne). */
export function balanceAnalytique(lignes: (LigneEd & { ventilation?: unknown })[], sections: SectionEd[]) {
  const sDe = new Map(sections.map((s) => [s.id, s]));
  const m = new Map<string, { section: SectionEd; compte: string; debit: number; credit: number }>();
  let nonVentile = 0;
  for (const l of lignes) {
    if (!/^[67]/.test(l.compte)) continue;
    const v = Array.isArray(l.ventilation) ? (l.ventilation as { sectionId: string; pct: number }[]) : [];
    if (!v.length) { nonVentile += l.debit - l.credit; continue; }
    for (const x of v) {
      const s = sDe.get(x.sectionId); if (!s) continue;
      const k = `${s.id}|${l.compte}`;
      const e = m.get(k) ?? { section: s, compte: l.compte, debit: 0, credit: 0 };
      e.debit += (l.debit * x.pct) / 100; e.credit += (l.credit * x.pct) / 100; m.set(k, e);
    }
  }
  const parSection = sections.map((s) => {
    const ls = [...m.values()].filter((x) => x.section.id === s.id).sort((a, b) => a.compte.localeCompare(b.compte)).map((x) => ({ compte: x.compte, intitule: intituleCompte(x.compte), debit: r2(x.debit), credit: r2(x.credit), solde: r2(x.debit - x.credit) }));
    const charges = r2(ls.filter((l) => l.compte.startsWith("6")).reduce((t, l) => t + l.solde, 0)), produits = r2(-ls.filter((l) => l.compte.startsWith("7")).reduce((t, l) => t + l.solde, 0));
    return { ...s, lignes: ls, charges, produits, resultat: r2(produits - charges) };
  }).filter((s) => s.lignes.length);
  return { sections: parSection, nonVentile: r2(nonVentile) };
}
