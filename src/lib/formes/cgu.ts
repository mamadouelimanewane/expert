// Contribution globale unique (CGU) et petites entreprises individuelles — Sénégal.
// CGI : art. 134 (la CGU remplace notamment la TVA et l'impôt sur le revenu), art. 135 (personnes physiques,
// chiffre d'affaires annuel toutes taxes comprises n'excédant pas 50 millions FCFA), art. 136 (exclusions,
// dont les professions non commerciales), art. 138 (option pour le réel avant le 31 janvier, irrévocable),
// art. 448-2 (factures toutes taxes comprises, sans mention de TVA).
// Taux publiés par la DGID : 2 % pour les commerçants, 5 % pour les prestataires de services.
// Système minimal de trésorerie : AUDCIF révisé, art. 13 (seuils de chiffre d'affaires par activité).
// Montants indicatifs : la loi de finances en vigueur fait foi.

export const SEUIL_CGU = 50_000_000;
export const TAUX_CGU = { NEGOCE: 0.02, SERVICES: 0.05 } as const;
export type ActiviteCgu = keyof typeof TAUX_CGU;
export const SEUILS_SMT = { NEGOCE: 60_000_000, ARTISANAT: 40_000_000, SERVICES: 30_000_000 } as const;
export const SOURCES_CGU = ["CGI, art. 134 à 138", "CGI, art. 448-2 (facturation TTC)", "AUDCIF révisé, art. 13 (système minimal de trésorerie)"];

export function eligibiliteCgu(p: { personnePhysique: boolean; professionNonCommerciale?: boolean; chiffreAffairesTTC: number }) {
  const motifs: string[] = [];
  if (!p.personnePhysique) motifs.push("La CGU est réservée aux personnes physiques : une société en est exclue.");
  if (p.professionNonCommerciale) motifs.push("Les professions non commerciales sont exclues de la CGU (CGI, art. 136).");
  if (p.chiffreAffairesTTC > SEUIL_CGU) motifs.push(`Chiffre d'affaires supérieur à ${SEUIL_CGU.toLocaleString("fr-FR")} F TTC : régime réel.`);
  return { eligible: motifs.length === 0, motifs };
}

/** CGU indicative sur le chiffre d'affaires TTC de l'année. */
export function calculCgu(chiffreAffairesTTC: number, activite: ActiviteCgu) {
  const taux = TAUX_CGU[activite];
  const montant = Math.round(Math.max(0, chiffreAffairesTTC) * taux);
  return { taux, montant, parTrimestre: Math.round(montant / 4) };
}

/** Projection sur l'année et alerte à l'approche du seuil. */
export function alerteSeuilCgu(cumulTTC: number, moisEcoules: number) {
  const projection = moisEcoules > 0 ? Math.round((cumulTTC / moisEcoules) * 12) : cumulTTC;
  const ratio = projection / SEUIL_CGU;
  const niveau = cumulTTC > SEUIL_CGU ? "DEPASSE" : ratio >= 1 ? "PROJECTION_DEPASSE" : ratio >= 0.8 ? "PROCHE" : "OK";
  const message = { DEPASSE: "Seuil de la CGU dépassé : préparer le passage au régime réel.", PROJECTION_DEPASSE: "Au rythme actuel, le seuil de la CGU sera dépassé dans l'année.", PROCHE: "Le chiffre d'affaires projeté approche du seuil de la CGU.", OK: "" }[niveau];
  return { projection, niveau, message };
}

export function smtPossible(chiffreAffaires: number, activite: keyof typeof SEUILS_SMT) {
  return chiffreAffaires <= SEUILS_SMT[activite];
}

export type MouvementE = { date: Date | string; sens: string; montant: number; libelle?: string; mode?: string; piece?: string | null };

/** Synthèse du registre de l'entreprenant : recettes, achats et trésorerie par mois. */
export function syntheseRegistre(mvts: MouvementE[], exercice: number) {
  const mois = Array.from({ length: 12 }, (_, i) => ({ mois: i + 1, recettes: 0, achats: 0 }));
  for (const m of mvts) {
    const d = new Date(m.date);
    if (d.getUTCFullYear() !== exercice) continue;
    const l = mois[d.getUTCMonth()];
    if (m.sens === "RECETTE") l.recettes += m.montant; else l.achats += m.montant;
  }
  let cumul = 0;
  const parMois = mois.map((l) => { cumul += l.recettes - l.achats; return { ...l, solde: Math.round(l.recettes - l.achats), cumul: Math.round(cumul) }; });
  const recettes = Math.round(mois.reduce((t, l) => t + l.recettes, 0));
  const achats = Math.round(mois.reduce((t, l) => t + l.achats, 0));
  const moisAvecActivite = mois.reduce((dernier, l, i) => (l.recettes || l.achats ? i + 1 : dernier), 0);
  return { parMois, recettes, achats, solde: recettes - achats, moisAvecActivite };
}

const cel = (v: string | number) => { const s = String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function registreCsv(mvts: MouvementE[]) {
  const t = ["Date;Nature;Libellé;Mode;Pièce;Montant"];
  for (const m of [...mvts].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())) t.push([new Date(m.date).toISOString().slice(0, 10), m.sens === "RECETTE" ? "Recette" : "Achat", m.libelle ?? "", m.mode ?? "", m.piece ?? "", m.montant].map(cel).join(";"));
  return t.join("\n");
}
