// Restructuration et retournement : passif exigible par créancier, échéancier proposé, signaux et orientation parmi
// les procédures de l'Acte uniforme portant organisation des procédures collectives d'apurement du passif (révisé en
// 2015). L'orientation est indicative : le choix d'une procédure relève de l'avocat et du dirigeant.

export type Solde = { compte: string; solde: number };
export type Creancier = { id: string; nom: string; categorie: "FISCAL" | "SOCIAL" | "BANQUE" | "FOURNISSEUR" | "AUTRE"; montant: number; echu: number; privilegie: boolean; proposition: { moratoireMois: number; nbEcheances: number; abandonPct: number } };

const CATEGORIES: [RegExp, Creancier["categorie"], string][] = [[/^44/, "FISCAL", "Administration fiscale"], [/^43/, "SOCIAL", "Organismes sociaux"], [/^(16|17|56)/, "BANQUE", "Banques et établissements de crédit"], [/^40/, "FOURNISSEUR", "Fournisseurs"], [/^(42|46|47)/, "AUTRE", "Personnel, associés et divers"]];

/** Passif exigible regroupé par catégorie de créanciers, à partir de la balance (soldes créditeurs). */
export function passifParCategorie(soldes: Solde[]) {
  return CATEGORIES.map(([re, categorie, libelle]) => ({ categorie, libelle, montant: Math.round(-soldes.filter((s) => re.test(s.compte) && s.solde < 0).reduce((t, s) => t + s.solde, 0)) })).filter((c) => c.montant > 0);
}

export function signaux(o: { soldes: Solde[]; capitalSocial: number | null; resultat: number; tresorerieMensuelleDisponible: number; passifEchu: number }) {
  const cp = -o.soldes.filter((s) => /^1[0-5]/.test(s.compte)).reduce((t, s) => t + s.solde, 0) + o.resultat;
  const actifDisponible = Math.max(0, o.soldes.filter((s) => s.compte.startsWith("5") && s.solde > 0).reduce((t, s) => t + s.solde, 0));
  const l: { niveau: "ALERTE" | "ATTENTION" | "INFO"; texte: string }[] = [];
  if (o.capitalSocial && cp < o.capitalSocial / 2) l.push({ niveau: "ALERTE", texte: "Capitaux propres inférieurs à la moitié du capital social : décision des associés requise dans les délais légaux (Acte uniforme sur les sociétés commerciales)." });
  if (o.resultat < 0) l.push({ niveau: "ATTENTION", texte: "Exercice déficitaire." });
  if (o.passifEchu > actifDisponible) l.push({ niveau: "ALERTE", texte: "Passif échu supérieur à la trésorerie disponible : vérifier s'il y a cessation des paiements (impossibilité de faire face au passif exigible avec l'actif disponible)." });
  if (o.tresorerieMensuelleDisponible < 0) l.push({ niveau: "ATTENTION", texte: "Flux de trésorerie mensuel négatif : le plan doit d'abord restaurer la trésorerie d'exploitation." });
  return { capitauxPropres: Math.round(cp), actifDisponible: Math.round(actifDisponible), alertes: l };
}

export function orientation(o: { cessationPaiements: boolean; depuisJours: number | null; redressable: boolean }) {
  if (!o.cessationPaiements) return { procedure: "Conciliation ou règlement préventif", explication: "En l'absence de cessation des paiements, privilégier une négociation amiable (conciliation, confidentielle) ou, si un accord collectif est nécessaire, le règlement préventif, qui suspend les poursuites sur la base d'un concordat préventif.", urgence: false };
  if (o.redressable) return { procedure: "Redressement judiciaire", explication: `En cessation des paiements, la déclaration doit être faite dans le délai légal${o.depuisJours !== null ? ` (cessation constatée depuis ${o.depuisJours} jours)` : ""}. Le redressement judiciaire permet de proposer un concordat de redressement si l'entreprise est viable.`, urgence: true };
  return { procedure: "Liquidation des biens", explication: "Si l'entreprise n'est pas en mesure de se redresser, la liquidation des biens s'impose ; consulter sans délai un avocat.", urgence: true };
}

/** Échéancier proposé à chaque créancier : moratoire, nombre d'échéances, abandon éventuel. */
export function echeancier(creanciers: Creancier[], horizonMois = 24) {
  const mois = Array.from({ length: horizonMois }, () => 0);
  const lignes = creanciers.map((c) => {
    const du = c.montant * (1 - c.proposition.abandonPct / 100);
    const n = Math.max(1, c.proposition.nbEcheances);
    const echeance = du / n;
    for (let i = 0; i < n; i++) { const m = c.proposition.moratoireMois + i; if (m < horizonMois) mois[m] += echeance; }
    return { ...c, du: Math.round(du), echeance: Math.round(echeance), depasse: c.proposition.moratoireMois + n > horizonMois };
  });
  return { lignes, parMois: mois.map((v) => Math.round(v)), total: Math.round(lignes.reduce((s, l) => s + l.du, 0)), abandons: Math.round(creanciers.reduce((s, c) => s + (c.montant * c.proposition.abandonPct) / 100, 0)) };
}
