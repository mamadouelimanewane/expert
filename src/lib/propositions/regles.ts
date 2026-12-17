// ─────────────────────────────────────────────────────────────────────────────
// Proposition commerciale → lettre de mission → facturation récurrente.
// Partie pure : lignes de services, totaux, échéancier, revalorisation.
// ─────────────────────────────────────────────────────────────────────────────

export type Frequence = "MENSUEL" | "TRIMESTRIEL" | "ANNUEL" | "PONCTUEL";
export type LigneProposition = { designation: string; frequence: Frequence; montantHT: number; description?: string };

export const FREQUENCES: Record<Frequence, { libelle: string; parAn: number; mois: number }> = {
  MENSUEL: { libelle: "par mois", parAn: 12, mois: 1 },
  TRIMESTRIEL: { libelle: "par trimestre", parAn: 4, mois: 3 },
  ANNUEL: { libelle: "par an", parAn: 1, mois: 12 },
  PONCTUEL: { libelle: "une fois", parAn: 0, mois: 0 },
};

export const CATALOGUE: LigneProposition[] = [
  { designation: "Tenue de la comptabilité", frequence: "MENSUEL", montantHT: 150_000 },
  { designation: "Déclarations fiscales mensuelles (TVA, retenues)", frequence: "MENSUEL", montantHT: 50_000 },
  { designation: "Paie et déclarations sociales (jusqu'à 10 salariés)", frequence: "MENSUEL", montantHT: 75_000 },
  { designation: "États financiers annuels et liasse fiscale", frequence: "ANNUEL", montantHT: 600_000 },
  { designation: "Tableau de bord trimestriel et rendez-vous de gestion", frequence: "TRIMESTRIEL", montantHT: 150_000 },
  { designation: "Reprise de comptabilité / mise à niveau", frequence: "PONCTUEL", montantHT: 500_000 },
  { designation: "Commissariat aux comptes", frequence: "ANNUEL", montantHT: 2_500_000 },
];

export function validerLignes(x: unknown): LigneProposition[] | null {
  if (!Array.isArray(x) || !x.length || x.length > 30) return null;
  const res: LigneProposition[] = [];
  for (const l of x as Record<string, unknown>[]) {
    const designation = String(l?.designation ?? "").trim().slice(0, 200);
    const frequence = String(l?.frequence ?? "") as Frequence;
    const montantHT = Math.round(Number(l?.montantHT));
    if (!designation || !(frequence in FREQUENCES) || !(montantHT > 0)) return null;
    res.push({ designation, frequence, montantHT, description: l?.description ? String(l.description).slice(0, 500) : undefined });
  }
  return res;
}

/** Montants : récurrent annualisé, ponctuel, et valeur de la première année. */
export function totauxProposition(lignes: LigneProposition[], tauxTva = 18) {
  const annuelHT = lignes.reduce((s, l) => s + l.montantHT * FREQUENCES[l.frequence].parAn, 0);
  const ponctuelHT = lignes.filter((l) => l.frequence === "PONCTUEL").reduce((s, l) => s + l.montantHT, 0);
  const mensuelEquivalentHT = Math.round(annuelHT / 12);
  const premiereAnneeHT = annuelHT + ponctuelHT;
  return { annuelHT, ponctuelHT, mensuelEquivalentHT, premiereAnneeHT, premiereAnneeTTC: Math.round(premiereAnneeHT * (1 + tauxTva / 100)) };
}

export function ajouterMois(d: Date, n: number) {
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const dernier = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(d.getUTCDate(), dernier));
  return r;
}

/** Premier jour de facturation : le 1er du mois suivant l'acceptation. */
export function premiereEcheance(acceptation: Date) {
  return new Date(Date.UTC(acceptation.getUTCFullYear(), acceptation.getUTCMonth() + 1, 1));
}

/**
 * Prochaine facture d'un abonnement : date suivante, et montant revalorisé
 * si l'anniversaire du contrat est passé (indexation annuelle convenue).
 */
export function avancerEcheance(r: { prochaineDate: Date; frequence: Frequence; montantHT: number; revalorisationPct?: number | null; dateAnniversaire?: Date | null }) {
  const suivante = ajouterMois(r.prochaineDate, FREQUENCES[r.frequence].mois || 12);
  let montantHT = r.montantHT;
  let anniversaire = r.dateAnniversaire ?? null;
  let revalorise = false;
  if (r.revalorisationPct && anniversaire && suivante >= anniversaire) {
    montantHT = Math.round(r.montantHT * (1 + r.revalorisationPct / 100));
    anniversaire = ajouterMois(anniversaire, 12);
    revalorise = true;
  }
  return { prochaineDate: suivante, montantHT, dateAnniversaire: anniversaire, revalorise };
}

export function libellePeriode(d: Date, f: Frequence) {
  const mois = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  if (f === "MENSUEL") return mois;
  if (f === "TRIMESTRIEL") return `T${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
  return `exercice ${d.getUTCFullYear()}`;
}
