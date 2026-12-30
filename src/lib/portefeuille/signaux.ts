// ─────────────────────────────────────────────────────────────────────────────
// Signaux du portefeuille : sur tous les dossiers à la fois, ce qui mérite
// l'attention de l'expert aujourd'hui (risque) et ce qui peut devenir une
// mission de conseil (occasion). Calculés à partir des écritures et des
// demandes au client ; chaque signal donne ses chiffres, rien n'est deviné.
// ─────────────────────────────────────────────────────────────────────────────

export type LigneSignal = { date: string; montant: number; debitCompte: string; creditCompte: string };

export type Signal = {
  clientId: string;
  client: string;
  code: "TRESORERIE_BAISSE" | "TVA_ANORMALE" | "CLIENT_SILENCIEUX" | "RESULTAT_NEGATIF";
  nature: "RISQUE" | "OCCASION";
  titre: string;
  detail: string;
  poids: number;
  lien: string;
};

const mois = (d: string) => d.slice(0, 7);
export function moisAvant(ref: string, n: number) {
  const [a, m] = ref.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 - n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");

/** Flux par mois : trésorerie nette (classe 5), TVA collectée (443), produits (7), charges (6). */
export function fluxMensuels(lignes: LigneSignal[]) {
  const parMois = new Map<string, { treso: number; tva: number; produits: number; charges: number; ca: number }>();
  for (const l of lignes) {
    const k = mois(l.date);
    const v = parMois.get(k) ?? { treso: 0, tva: 0, produits: 0, charges: 0, ca: 0 };
    if (l.debitCompte.startsWith("5")) v.treso += l.montant;
    if (l.creditCompte.startsWith("5")) v.treso -= l.montant;
    if (l.creditCompte.startsWith("443")) v.tva += l.montant;
    if (l.debitCompte.startsWith("443")) v.tva -= l.montant;
    if (l.creditCompte.startsWith("7")) v.produits += l.montant;
    if (l.debitCompte.startsWith("7")) v.produits -= l.montant;
    if (l.creditCompte.startsWith("70")) v.ca += l.montant;
    if (l.debitCompte.startsWith("70")) v.ca -= l.montant;
    if (l.debitCompte.startsWith("6")) v.charges += l.montant;
    if (l.creditCompte.startsWith("6")) v.charges -= l.montant;
    parMois.set(k, v);
  }
  return parMois;
}

export function signauxDossier(p: {
  clientId: string; client: string; lignes: LigneSignal[]; moisReference: string;
  demandesEnAttente: { depuisJours: number }[];
}): Signal[] {
  const res: Signal[] = [];
  const flux = fluxMensuels(p.lignes);
  const v = (k: string) => flux.get(k) ?? { treso: 0, tva: 0, produits: 0, charges: 0, ca: 0 };
  const ref = p.moisReference; // dernier mois complet
  const base = { clientId: p.clientId, client: p.client };

  // Trésorerie : flux net des deux derniers mois négatif et significatif.
  const treso2 = v(ref).treso + v(moisAvant(ref, 1)).treso;
  const encaissementsMoyens = [0, 1, 2, 3, 4, 5].reduce((s, i) => s + Math.max(0, v(moisAvant(ref, i)).ca), 0) / 6;
  if (treso2 < -1_000_000 && (encaissementsMoyens === 0 || -treso2 > 0.3 * encaissementsMoyens)) {
    res.push({ ...base, code: "TRESORERIE_BAISSE", nature: "RISQUE", titre: "Trésorerie en baisse", detail: `${f(-treso2)} FCFA de sorties nettes sur les deux derniers mois.`, poids: 30, lien: "/analysis/cash-forecast-13s" });
  }

  // TVA collectée du mois très différente de la moyenne des 5 mois précédents.
  const precedents = [1, 2, 3, 4, 5].map((i) => v(moisAvant(ref, i)).tva);
  const moyenneTva = precedents.reduce((a, b) => a + b, 0) / 5;
  const tvaMois = v(ref).tva;
  if (moyenneTva > 100_000 && precedents.filter((x) => x > 0).length >= 3) {
    const ecart = (tvaMois - moyenneTva) / moyenneTva;
    if (Math.abs(ecart) >= 0.5) {
      res.push({ ...base, code: "TVA_ANORMALE", nature: "RISQUE", titre: ecart < 0 ? "TVA collectée anormalement basse" : "TVA collectée anormalement haute", detail: `${f(tvaMois)} FCFA ce mois-ci contre ${f(moyenneTva)} FCFA en moyenne (${ecart > 0 ? "+" : ""}${Math.round(ecart * 100)} %). Vérifier ventes non saisies ou erreur de taux.`, poids: 25, lien: "/fiscalite/declaration-tva" });
    }
  }

  // Client qui ne répond plus : demandes envoyées sans réponse depuis plus de 30 jours.
  const anciennes = p.demandesEnAttente.filter((d) => d.depuisJours > 30);
  if (anciennes.length) {
    const max = Math.max(...anciennes.map((d) => d.depuisJours));
    res.push({ ...base, code: "CLIENT_SILENCIEUX", nature: "RISQUE", titre: "Client qui ne répond plus", detail: `${anciennes.length} demande(s) sans réponse, la plus ancienne depuis ${max} jours.`, poids: 15 + Math.min(10, anciennes.length * 2), lien: "/demandes" });
  }

  // Occasion : résultat négatif sur six mois (les autres occasions viennent du détecteur de missions).
  const resultat6 = [0, 1, 2, 3, 4, 5].reduce((s, i) => s + v(moisAvant(ref, i)).produits - v(moisAvant(ref, i)).charges, 0);
  const produits6 = [0, 1, 2, 3, 4, 5].reduce((s, i) => s + v(moisAvant(ref, i)).produits, 0);
  if (produits6 > 3_000_000 && resultat6 < -0.05 * produits6) {
    res.push({ ...base, code: "RESULTAT_NEGATIF", nature: "OCCASION", titre: "Pertes sur six mois : proposer un accompagnement", detail: `Résultat provisoire de ${f(resultat6)} FCFA sur six mois. Mission possible : diagnostic, plan de redressement, prévention des difficultés.`, poids: 20, lien: "/commercial/proposals" });
  }
  return res;
}

export function trierSignaux(s: Signal[]) {
  return [...s].sort((a, b) => b.poids - a.poids || a.client.localeCompare(b.client));
}
