// Comptabilité publique — exécution du budget d'un établissement public ou d'une agence.
// Principes : séparation ordonnateur / comptable ; dépenses en quatre phases (engagement,
// liquidation, ordonnancement par l'ordonnateur, paiement par le comptable après visa) ;
// recettes : émission du titre par l'ordonnateur, prise en charge et recouvrement par le comptable.
// Cadre : directive n° 07/2009/CM/UEMOA (règlement général sur la comptabilité publique) et
// décret n° 2011-1880 du 24 novembre 2011 portant RGCP au Sénégal.

export type LigneBudget = { id: string; nature: string; code: string; libelle: string; creditInitial: number; modifications: number };
export type Operation = { id?: string; ligneId: string; nature: string; engage: number; liquide: number; ordonnance: number; paye: number; visaComptable: boolean; motifRejet?: string | null };

export const ETAPES_DEPENSE = ["ENGAGER", "LIQUIDER", "ORDONNANCER", "VISER", "REJETER", "PAYER"] as const;
export type Etape = (typeof ETAPES_DEPENSE)[number];

const arr = (n: number) => Math.round(n * 100) / 100;
export const creditsOuverts = (l: Pick<LigneBudget, "creditInitial" | "modifications">) => arr(l.creditInitial + l.modifications);

/** Situation d'exécution ligne par ligne et totaux, dépenses et recettes. */
export function execution(lignes: LigneBudget[], operations: Operation[]) {
  const parLigne = lignes.map((l) => {
    const ops = operations.filter((o) => o.ligneId === l.id);
    const s = (k: "engage" | "liquide" | "ordonnance" | "paye") => arr(ops.reduce((t, o) => t + (o[k] || 0), 0));
    const ouverts = creditsOuverts(l);
    const engage = s("engage"), liquide = s("liquide"), ordonnance = s("ordonnance"), paye = s("paye");
    if (l.nature === "RECETTE") {
      return { ...l, ouverts, engage, liquide, ordonnance, paye, disponible: 0, resteAPayer: arr(ordonnance - paye), taux: ouverts ? Math.round((ordonnance / ouverts) * 1000) / 10 : 0, tauxRecouvrement: ordonnance ? Math.round((paye / ordonnance) * 1000) / 10 : 0 };
    }
    return { ...l, ouverts, engage, liquide, ordonnance, paye, disponible: arr(ouverts - engage), resteAPayer: arr(ordonnance - paye), taux: ouverts ? Math.round((engage / ouverts) * 1000) / 10 : 0, tauxRecouvrement: 0 };
  });
  const tot = (nature: string) => {
    const l = parLigne.filter((x) => x.nature === nature);
    const s = (k: "ouverts" | "engage" | "liquide" | "ordonnance" | "paye" | "disponible" | "resteAPayer") => arr(l.reduce((t, x) => t + x[k], 0));
    return { ouverts: s("ouverts"), engage: s("engage"), liquide: s("liquide"), ordonnance: s("ordonnance"), paye: s("paye"), disponible: s("disponible"), resteAPayer: s("resteAPayer") };
  };
  const depenses = tot("DEPENSE"), recettes = tot("RECETTE");
  return {
    lignes: parLigne, depenses, recettes,
    // Résultat d'exécution : recettes recouvrées moins dépenses payées (vue de trésorerie).
    soldeExecution: arr(recettes.paye - depenses.paye),
    alertes: parLigne.filter((x) => x.nature === "DEPENSE" && x.disponible < 0).map((x) => `Ligne ${x.code} : engagements supérieurs aux crédits ouverts (${Math.round(-x.disponible).toLocaleString("fr-FR")} F).`),
  };
}

/**
 * Contrôle d'une étape avant de l'enregistrer. Renvoie un message d'erreur, ou null si l'étape est permise.
 * `disponibleLigne` : crédits disponibles sur la ligne, hors cette opération.
 */
export function controleEtape(op: Operation, etape: Etape, montant: number, disponibleLigne: number, motif?: string): string | null {
  const recette = op.nature === "RECETTE";
  if (etape !== "VISER" && etape !== "REJETER" && !(montant > 0)) return "Le montant doit être positif.";
  switch (etape) {
    case "ENGAGER":
      if (recette) return "Une recette ne s'engage pas : émettez directement le titre.";
      if (montant > arr(disponibleLigne)) return `Crédits insuffisants sur la ligne : disponible ${Math.round(disponibleLigne).toLocaleString("fr-FR")} F.`;
      return null;
    case "LIQUIDER":
      if (recette) return "Pour une recette, utilisez l'émission du titre.";
      if (arr(op.liquide + montant) > op.engage) return "La liquidation ne peut dépasser le montant engagé.";
      return null;
    case "ORDONNANCER":
      if (!recette && arr(op.ordonnance + montant) > op.liquide) return "Le mandat ne peut dépasser le montant liquidé.";
      if (op.visaComptable) return "Opération déjà visée par le comptable : créez une nouvelle opération pour un complément.";
      return null;
    case "VISER":
      if (op.ordonnance <= 0) return recette ? "Aucun titre émis à prendre en charge." : "Aucun mandat à viser.";
      if (op.visaComptable) return "Déjà visé.";
      return null;
    case "REJETER":
      if (op.ordonnance <= 0) return "Rien à rejeter.";
      if (op.visaComptable) return "Un mandat visé ne peut plus être rejeté.";
      if (!motif?.trim()) return "Le motif du rejet est obligatoire.";
      return null;
    case "PAYER":
      if (!op.visaComptable) return recette ? "Le titre doit être pris en charge par le comptable avant tout recouvrement." : "Le comptable doit viser le mandat avant paiement.";
      if (arr(op.paye + montant) > op.ordonnance) return recette ? "Le recouvrement dépasse le titre émis." : "Le paiement dépasse le montant ordonnancé.";
      return null;
  }
}

/** Applique une étape (après contrôle) et renvoie les champs à mettre à jour. */
export function appliquerEtape(op: Operation, etape: Etape, montant: number, motif?: string, maintenant = new Date()) {
  switch (etape) {
    case "ENGAGER": return { engage: arr(op.engage + montant), engageLe: maintenant };
    case "LIQUIDER": return { liquide: arr(op.liquide + montant), liquideLe: maintenant };
    case "ORDONNANCER":
      // Pour une recette, le titre vaut engagement et liquidation.
      return op.nature === "RECETTE"
        ? { ordonnance: arr(op.ordonnance + montant), engage: arr(op.engage + montant), liquide: arr(op.liquide + montant), ordonnanceLe: maintenant, motifRejet: null }
        : { ordonnance: arr(op.ordonnance + montant), ordonnanceLe: maintenant, motifRejet: null };
    case "VISER": return { visaComptable: true, visaLe: maintenant, motifRejet: null };
    case "REJETER": return { ordonnance: 0, ordonnanceLe: null, motifRejet: motif ?? "" };
    case "PAYER": return { paye: arr(op.paye + montant), payeLe: maintenant };
  }
}

/** Phase atteinte, pour l'affichage. */
export function phase(op: Operation): string {
  if (op.nature === "RECETTE") {
    if (op.paye >= op.ordonnance && op.ordonnance > 0) return "Recouvré";
    if (op.paye > 0) return "Recouvré en partie";
    if (op.visaComptable) return "Pris en charge";
    return op.ordonnance > 0 ? "Titre émis" : op.motifRejet ? "Rejeté" : "À émettre";
  }
  if (op.paye > 0 && op.paye >= op.ordonnance) return "Payé";
  if (op.paye > 0) return "Payé en partie";
  if (op.visaComptable) return "Visé, à payer";
  if (op.motifRejet) return "Rejeté par le comptable";
  if (op.ordonnance > 0) return "Ordonnancé";
  if (op.liquide > 0) return "Liquidé";
  return op.engage > 0 ? "Engagé" : "Brouillon";
}

const cel = (v: string | number) => { const s = String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** État d'exécution budgétaire au format CSV (séparateur « ; »). */
export function executionCsv(ex: ReturnType<typeof execution>) {
  const t = ["Nature;Code;Libellé;Crédits ouverts;Engagé;Liquidé;Ordonnancé / émis;Payé / recouvré;Disponible;Reste à payer / recouvrer;Taux %"];
  for (const l of ex.lignes) t.push([l.nature === "RECETTE" ? "Recette" : "Dépense", l.code, l.libelle, l.ouverts, l.engage, l.liquide, l.ordonnance, l.paye, l.disponible, l.resteAPayer, l.taux].map(cel).join(";"));
  return t.join("\n");
}

// ── Comptes de fin d'exercice ────────────────────────────────────────────────
// Séparation des ordonnateurs et des comptables : l'ordonnateur rend le compte administratif (exécution de ses
// engagements, mandats et titres), l'agent comptable le compte de gestion (prises en charge, paiements,
// recouvrements, trésorerie). Les deux doivent concorder ; la Cour des comptes les rapproche.

/** Compte administratif de l'ordonnateur. */
export function compteAdministratif(lignes: LigneBudget[], operations: Operation[]) {
  const ex = execution(lignes, operations);
  const dep = ex.lignes.filter((l) => l.nature === "DEPENSE").map((l) => ({ code: l.code, libelle: l.libelle, previsions: l.ouverts, engagements: l.engage, mandats: l.ordonnance, resteAMandater: arr(l.engage - l.ordonnance), creditsNonEngages: l.disponible, taux: l.ouverts ? Math.round((l.ordonnance / l.ouverts) * 1000) / 10 : 0 }));
  const rec = ex.lignes.filter((l) => l.nature === "RECETTE").map((l) => ({ code: l.code, libelle: l.libelle, previsions: l.ouverts, titres: l.ordonnance, ecart: arr(l.ordonnance - l.ouverts), taux: l.ouverts ? Math.round((l.ordonnance / l.ouverts) * 1000) / 10 : 0 }));
  const t = <T,>(l: T[], k: keyof T) => arr(l.reduce((s, x) => s + (Number(x[k]) || 0), 0));
  const totalDep = { previsions: t(dep, "previsions"), engagements: t(dep, "engagements"), mandats: t(dep, "mandats"), resteAMandater: t(dep, "resteAMandater"), creditsNonEngages: t(dep, "creditsNonEngages") };
  const totalRec = { previsions: t(rec, "previsions"), titres: t(rec, "titres"), ecart: t(rec, "ecart") };
  return { depenses: dep, recettes: rec, totalDepenses: totalDep, totalRecettes: totalRec, resultatBudgetaire: totalRec.titres - totalDep.mandats };
}

/** Compte de gestion de l'agent comptable, avec la situation de trésorerie. */
export function compteDeGestion(lignes: LigneBudget[], operations: Operation[], tresorerieDebut: number) {
  const parLigne = (nature: string) => lignes.filter((l) => l.nature === nature).map((l) => {
    const ops = operations.filter((o) => o.ligneId === l.id);
    const prisEnCharge = arr(ops.filter((o) => o.visaComptable).reduce((s, o) => s + o.ordonnance, 0));
    const regle = arr(ops.reduce((s, o) => s + o.paye, 0));
    return { code: l.code, libelle: l.libelle, prisEnCharge, regle, reste: prisEnCharge - regle };
  });
  const dep = parLigne("DEPENSE"), rec = parLigne("RECETTE");
  const t = (l: { prisEnCharge: number; regle: number; reste: number }[]) => ({ prisEnCharge: l.reduce((s, x) => s + x.prisEnCharge, 0), regle: l.reduce((s, x) => s + x.regle, 0), reste: l.reduce((s, x) => s + x.reste, 0) });
  const td = t(dep), tr = t(rec);
  const rejets = operations.filter((o) => o.motifRejet).length;
  return {
    depenses: dep, recettes: rec, totalDepenses: td, totalRecettes: tr, rejets,
    tresorerie: { debut: arr(tresorerieDebut), encaissements: tr.regle, decaissements: td.regle, fin: arr(tresorerieDebut + tr.regle - td.regle) },
  };
}

/** Concordance du compte administratif et du compte de gestion, ligne par ligne. */
export function concordance(ca: ReturnType<typeof compteAdministratif>, cg: ReturnType<typeof compteDeGestion>) {
  const ecarts: { nature: string; code: string; libelle: string; ordonnateur: number; comptable: number; ecart: number; explication: string }[] = [];
  for (const d of ca.depenses) { const g = cg.depenses.find((x) => x.code === d.code); const c = g?.prisEnCharge ?? 0; if (d.mandats !== c) ecarts.push({ nature: "Dépense", code: d.code, libelle: d.libelle, ordonnateur: d.mandats, comptable: c, ecart: d.mandats - c, explication: "Mandats émis non encore pris en charge (visa en attente)" }); }
  for (const r of ca.recettes) { const g = cg.recettes.find((x) => x.code === r.code); const c = g?.prisEnCharge ?? 0; if (r.titres !== c) ecarts.push({ nature: "Recette", code: r.code, libelle: r.libelle, ordonnateur: r.titres, comptable: c, ecart: r.titres - c, explication: "Titres émis non encore pris en charge" }); }
  return { concordant: ecarts.length === 0, ecarts };
}
