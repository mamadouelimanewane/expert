// ─────────────────────────────────────────────────────────────────────────────
// Agent de pointage (« vouching ») : chaque écriture sélectionnée est rapprochée
// de la pièce lue dans la GED (montant, date, tiers). Il dit ce qui est
// justifié, ce qui l'est avec un écart, et ce qui ne l'est pas.
// ─────────────────────────────────────────────────────────────────────────────

export type EcriturePointee = { id: string; date: string; libelle: string; montant: number; debitCompte: string; creditCompte: string };
export type Piece = { id: string; nom: string; fournisseur: string | null; numero: string | null; date: string | null; totalTTC: number | null };
export type Resultat = {
  ecriture: EcriturePointee;
  statut: "JUSTIFIEE" | "ECART" | "NON_JUSTIFIEE";
  piece: Piece | null;
  ecartMontant: number | null;
  ecartJours: number | null;
  motif: string;
};

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const mots = (s: string) => new Set(sansAccents(s).split(/[^a-z0-9]+/).filter((m) => m.length >= 3 && !["sarl", "sas", "ste", "societe", "facture", "achat", "vente", "les", "des"].includes(m)));
const jours = (a: string, b: string) => Math.round(Math.abs(Date.parse(`${a.slice(0, 10)}T00:00:00Z`) - Date.parse(`${b.slice(0, 10)}T00:00:00Z`)) / 86_400_000);

export function pointer(ecritures: EcriturePointee[], pieces: Piece[], opts: { toleranceJours?: number; tolerancePct?: number } = {}): Resultat[] {
  const tj = opts.toleranceJours ?? 45;
  const tp = opts.tolerancePct ?? 0.5;
  const utilisees = new Set<string>();
  // Les plus gros montants d'abord : ils sont les plus discriminants.
  const ordre = [...ecritures].sort((a, b) => b.montant - a.montant);
  const res = new Map<string, Resultat>();
  for (const e of ordre) {
    const motsE = mots(e.libelle);
    let meilleur: { p: Piece; score: number; ecart: number; j: number | null } | null = null;
    for (const p of pieces) {
      if (utilisees.has(p.id) || !p.totalTTC) continue;
      const ecart = p.totalTTC - e.montant;
      const relatif = Math.abs(ecart) / Math.max(1, e.montant) * 100;
      if (relatif > 20) continue;
      const j = p.date ? jours(p.date, e.date) : null;
      if (j !== null && j > tj) continue;
      const communs = p.fournisseur ? [...mots(p.fournisseur)].filter((m) => motsE.has(m)).length : 0;
      const score = (relatif <= tp ? 60 : relatif <= 5 ? 30 : 10) + (j === null ? 0 : j <= 3 ? 25 : j <= 15 ? 15 : 5) + Math.min(20, communs * 10) + (p.numero && sansAccents(e.libelle).includes(sansAccents(p.numero)) ? 30 : 0);
      if (!meilleur || score > meilleur.score) meilleur = { p, score, ecart, j };
    }
    if (meilleur && meilleur.score >= 55) {
      utilisees.add(meilleur.p.id);
      const exact = Math.abs(meilleur.ecart) / Math.max(1, e.montant) * 100 <= tp;
      res.set(e.id, {
        ecriture: e, piece: meilleur.p, ecartMontant: Math.round(meilleur.ecart), ecartJours: meilleur.j,
        statut: exact ? "JUSTIFIEE" : "ECART",
        motif: exact ? `Pièce « ${meilleur.p.nom} » : même montant${meilleur.j !== null ? `, ${meilleur.j} jour(s) d'écart` : ""}.` : `Pièce probable « ${meilleur.p.nom} » mais écart de ${Math.round(meilleur.ecart).toLocaleString("fr-FR")} FCFA.`,
      });
    } else {
      res.set(e.id, { ecriture: e, piece: null, ecartMontant: null, ecartJours: null, statut: "NON_JUSTIFIEE", motif: "Aucune pièce lue ne correspond (montant, date, tiers) : à réclamer au client." });
    }
  }
  return ecritures.map((e) => res.get(e.id)!);
}

/** Échantillon : les écritures au-dessus du seuil, puis un tirage systématique du reste. */
export function echantillon<T extends { montant: number }>(lignes: T[], seuil: number, taille: number): T[] {
  const cles = lignes.filter((l) => l.montant >= seuil).sort((a, b) => b.montant - a.montant);
  if (cles.length >= taille) return cles.slice(0, taille);
  const reste = lignes.filter((l) => l.montant < seuil).sort((a, b) => b.montant - a.montant);
  const besoin = taille - cles.length;
  if (!reste.length || besoin <= 0) return cles;
  const pas = Math.max(1, Math.floor(reste.length / besoin));
  const tires: T[] = [];
  for (let i = 0; i < reste.length && tires.length < besoin; i += pas) tires.push(reste[i]);
  return [...cles, ...tires];
}
