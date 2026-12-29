// Affacturage : repérage des factures clients cessibles, calcul d'une cession et écritures proposées.
//
// Les critères de « cessibilité » sont des critères de prudence du cabinet, paramétrables, et non des règles
// légales : chaque affactureur fixe les siens. Les écritures sont des propositions, à valider par l'expert ;
// le traitement dépend du recours (avec recours : la créance reste à l'actif et l'avance est une dette ;
// sans recours : la créance sort du bilan au profit de l'affactureur).

export type LigneCreance = { piece: string | null; tiersId: string | null; debit: number; credit: number; date: Date; echeance: Date | null };
export type TiersCreance = { id: string; nom: string; ninea?: string | null; societeLieeId?: string | null; delaiPaiementJours: number };

export type CriteresCessibilite = {
  /// Retard maximal admis après l'échéance (jours)
  retardMaxJours: number;
  /// Montant minimal d'une facture
  montantMin: number;
  /// Part maximale d'un même débiteur dans le portefeuille cessible (%)
  concentrationMaxPct: number;
};
export const CRITERES_DEFAUT: CriteresCessibilite = { retardMaxJours: 30, montantMin: 100_000, concentrationMaxPct: 30 };

export type FactureAnalysee = {
  piece: string;
  debiteur: string;
  tiersId: string;
  montant: number;
  date: string;
  echeance: string;
  joursAvantEcheance: number;
  cessible: boolean;
  motifs: string[];
};

const jour = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Regroupe les lignes clients non lettrées par pièce et applique les critères. */
export function analyserCreances(lignes: LigneCreance[], tiers: TiersCreance[], maintenant: Date, c: CriteresCessibilite = CRITERES_DEFAUT) {
  const parTiers = new Map(tiers.map((t) => [t.id, t]));
  type Groupe = { tiersId: string; piece: string; solde: number; date: Date; echeance: Date | null };
  const groupes = new Map<string, Groupe>();
  for (const l of lignes) {
    if (!l.tiersId) continue;
    const piece = l.piece?.trim() || `sans-pièce-${iso(l.date)}`;
    const k = `${l.tiersId}|${piece}`;
    const g = groupes.get(k) ?? { tiersId: l.tiersId, piece, solde: 0, date: l.date, echeance: l.echeance };
    g.solde += (l.debit || 0) - (l.credit || 0);
    if (l.debit > 0) { g.date = l.date < g.date ? l.date : g.date; g.echeance = l.echeance ?? g.echeance; }
    groupes.set(k, g);
  }
  // Règlements non rattachés à une facture (référence différente) : imputés sur les factures les plus anciennes du tiers.
  const parTiersGroupes = new Map<string, Groupe[]>();
  for (const g of groupes.values()) { const l = parTiersGroupes.get(g.tiersId); if (l) l.push(g); else parTiersGroupes.set(g.tiersId, [g]); }
  for (const liste of parTiersGroupes.values()) {
    let aImputer = -liste.filter((g) => g.solde < 0).reduce((s, g) => s + g.solde, 0);
    for (const g of liste.filter((x) => x.solde > 0).sort((a, b) => a.date.getTime() - b.date.getTime())) {
      if (aImputer <= 0) break;
      const p = Math.min(g.solde, aImputer);
      g.solde -= p; aImputer -= p;
    }
  }
  const factures: FactureAnalysee[] = [];
  for (const g of groupes.values()) {
    if (g.solde < 1) continue;
    const t = parTiers.get(g.tiersId);
    if (!t) continue;
    const echeance = g.echeance ?? new Date(g.date.getTime() + t.delaiPaiementJours * jour);
    const jours = Math.floor((echeance.getTime() - maintenant.getTime()) / jour);
    const motifs: string[] = [];
    if (-jours > c.retardMaxJours) motifs.push(`Échue depuis ${-jours} jours (au-delà de ${c.retardMaxJours}).`);
    if (g.solde < c.montantMin) motifs.push(`Montant inférieur à ${c.montantMin.toLocaleString("fr-FR")} FCFA.`);
    if (t.societeLieeId) motifs.push("Débiteur du même groupe : créance intragroupe, en général refusée.");
    if (!t.ninea?.trim()) motifs.push("Débiteur sans identifiant fiscal renseigné : l'affactureur voudra l'identifier.");
    if (g.piece.startsWith("sans-pièce")) motifs.push("Pas de numéro de facture sur l'écriture.");
    factures.push({ piece: g.piece, debiteur: t.nom, tiersId: t.id, montant: Math.round(g.solde), date: iso(g.date), echeance: iso(echeance), joursAvantEcheance: jours, cessible: motifs.length === 0, motifs });
  }
  // Concentration : au-delà du plafond, les plus grosses factures du débiteur dominant sont signalées.
  const cessibles = factures.filter((f) => f.cessible);
  const total = cessibles.reduce((s, f) => s + f.montant, 0);
  const parDebiteur = new Map<string, number>();
  for (const f of cessibles) parDebiteur.set(f.tiersId, (parDebiteur.get(f.tiersId) ?? 0) + f.montant);
  const concentrations: { debiteur: string; part: number }[] = [];
  for (const [id, m] of parDebiteur) {
    const part = total ? Math.round((m / total) * 100) : 0;
    if (part > c.concentrationMaxPct && parDebiteur.size > 1) concentrations.push({ debiteur: parTiers.get(id)?.nom ?? id, part });
  }
  factures.sort((a, b) => Number(b.cessible) - Number(a.cessible) || b.montant - a.montant);
  return {
    factures,
    synthese: {
      encoursClients: factures.reduce((s, f) => s + f.montant, 0),
      cessible: total,
      nombreCessibles: cessibles.length,
      nombreExclues: factures.length - cessibles.length,
      concentrations,
    },
  };
}

export type ConditionsContrat = { tauxAvance: number; commissionPct: number; tauxFinancement: number; retenuePct: number; recours: "AVEC_RECOURS" | "SANS_RECOURS" };

/** Montants d'une cession : avance versée, commission, frais de financement (prorata des jours jusqu'à l'échéance), retenue. */
export function calculerCession(montant: number, joursFinances: number, k: ConditionsContrat) {
  const r = (n: number) => Math.round(n);
  const avanceBrute = r((montant * k.tauxAvance) / 100);
  const commission = r((montant * k.commissionPct) / 100);
  const fraisFinancement = r((avanceBrute * k.tauxFinancement * Math.max(0, joursFinances)) / 36_000);
  const retenue = r((montant * k.retenuePct) / 100);
  const verse = Math.max(0, avanceBrute - commission - fraisFinancement);
  // Ce qui reste dû par l'affactureur une fois le débiteur payé (hors retenue, restituée en fin de contrat)
  const solde = Math.max(0, montant - avanceBrute - retenue);
  return { montant: r(montant), avanceBrute, commission, fraisFinancement, retenue, verse, solde };
}

export type ComptesAffacturage = { banque: string; clients: string; affactureur: string; retenue: string; detteAvance: string; commission: string; interets: string; tvaDeductible: string };
/// Comptes proposés (SYSCOHADA révisé), à valider par l'expert selon le plan du dossier.
export const COMPTES_PROPOSES: ComptesAffacturage = {
  banque: "521100", clients: "411100", affactureur: "471100", retenue: "471200", detteAvance: "561000",
  commission: "631800", interets: "674000", tvaDeductible: "445400",
};

export type LigneProposee = { compte: string; libelle: string; debit: number; credit: number };

/** Écritures proposées pour la remise d'une facture, selon le recours. La TVA sur commission est en option. */
export function ecrituresCession(c: ReturnType<typeof calculerCession>, k: Pick<ConditionsContrat, "recours">, piece: string, comptes: ComptesAffacturage = COMPTES_PROPOSES, tauxTvaCommission = 0): LigneProposee[] {
  const tva = Math.round((c.commission * tauxTvaCommission) / 100);
  const lib = `Affacturage ${piece}`;
  const L: LigneProposee[] = [];
  if (k.recours === "SANS_RECOURS") {
    // La créance est transférée à l'affactureur.
    L.push({ compte: comptes.affactureur, libelle: `${lib} — créance transférée`, debit: c.montant, credit: 0 });
    L.push({ compte: comptes.clients, libelle: `${lib} — créance cédée`, debit: 0, credit: c.montant });
    L.push({ compte: comptes.banque, libelle: `${lib} — avance reçue`, debit: c.verse - tva, credit: 0 });
    L.push({ compte: comptes.commission, libelle: `${lib} — commission d'affacturage`, debit: c.commission, credit: 0 });
    if (tva) L.push({ compte: comptes.tvaDeductible, libelle: `${lib} — TVA sur commission`, debit: tva, credit: 0 });
    if (c.fraisFinancement) L.push({ compte: comptes.interets, libelle: `${lib} — frais de financement`, debit: c.fraisFinancement, credit: 0 });
    L.push({ compte: comptes.affactureur, libelle: `${lib} — avance imputée`, debit: 0, credit: c.avanceBrute });
    if (c.retenue) {
      L.push({ compte: comptes.retenue, libelle: `${lib} — retenue de garantie`, debit: c.retenue, credit: 0 });
      L.push({ compte: comptes.affactureur, libelle: `${lib} — retenue de garantie`, debit: 0, credit: c.retenue });
    }
  } else {
    // Avec recours : la créance reste au bilan, l'avance est un financement à court terme.
    L.push({ compte: comptes.banque, libelle: `${lib} — avance reçue`, debit: c.verse - tva, credit: 0 });
    L.push({ compte: comptes.commission, libelle: `${lib} — commission d'affacturage`, debit: c.commission, credit: 0 });
    if (tva) L.push({ compte: comptes.tvaDeductible, libelle: `${lib} — TVA sur commission`, debit: tva, credit: 0 });
    if (c.fraisFinancement) L.push({ compte: comptes.interets, libelle: `${lib} — frais de financement`, debit: c.fraisFinancement, credit: 0 });
    L.push({ compte: comptes.detteAvance, libelle: `${lib} — avance de l'affactureur`, debit: 0, credit: c.avanceBrute });
  }
  return L.filter((l) => l.debit || l.credit);
}

export const equilibree = (l: LigneProposee[]) => Math.round(l.reduce((s, x) => s + x.debit - x.credit, 0)) === 0;

/** Rappels propres au contrat (inscription au RCCM, plafond). */
export function rappelsContrat(contrat: { inscriptionRccm: string; plafond: number }, encoursCede: number) {
  const r: string[] = [];
  if (contrat.inscriptionRccm === "A_FAIRE") r.push("Inscription du contrat au Registre du commerce et du crédit mobilier à vérifier : la loi uniforme la met à la charge de l'établissement de crédit.");
  if (contrat.plafond > 0 && encoursCede > contrat.plafond) r.push(`Encours cédé (${encoursCede.toLocaleString("fr-FR")} FCFA) au-dessus du plafond du contrat.`);
  return r;
}

export const SOURCES_AFFACTURAGE = [
  { libelle: "Sénégal — adoption des lois sur le crédit-bail et l'affacturage (21 mai 2026)", url: "https://www.vie-publique.sn/actualites/406/adoption-projets-de-loi-sur-le-credit-bail-et-affacturage" },
  { libelle: "Droit Médias Finance — inscription des contrats d'affacturage au RCCM", url: "https://droitmediasfinance.com/index.php/actualites/droit-bancaire/1291-senegal-le-cadre-juridique-de-laffacturage-sharmonise-avec-les-normes-communautaires" },
  { libelle: "Côte d'Ivoire — loi n° 2023-423 du 22 mai 2023 (citée par l'annexe fiscale 2026)", url: "https://www.dgbf.ci/wp-content/uploads/2025/11/Annexe1-Annexe-Fiscale.pdf" },
];
