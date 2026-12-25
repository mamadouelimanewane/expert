// ─────────────────────────────────────────────────────────────────────────────
// Inventaire physique — rapprochement avec le fichier (règles pures).
//
// Immobilisations : biens trouvés, manquants (sortie à constater), trouvés
// mais non inscrits (à immobiliser), écarts de localisation, biens hors
// service (dépréciation à examiner), avec la valeur nette comptable et les
// écritures proposées selon le SYSCOHADA révisé.
// Stocks : écarts entre quantités théoriques et comptées, valorisés au coût
// unitaire, et contrôle du double comptage.
// ─────────────────────────────────────────────────────────────────────────────

export type Comptage = { code: string; libelle: string | null; quantite: number; site: string | null; emplacement: string | null; etat: string; equipe: string; compteur: string };
export type Immobilisation = {
  code: string; libelle: string; categorie: string; valeur: number; dateAcquisition: Date; dateMiseEnService: Date | null;
  dureeAns: number | null; valeurResiduelle: number; localisation: string | null; statut: string;
};

export const normaliserCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

/** Comptes SYSCOHADA révisé déduits de la catégorie (à confirmer par le collaborateur). */
export function comptesImmobilisation(categorie: string): { brut: string; amortissement: string } {
  const c = categorie.toLowerCase();
  if (/informati|ordinateur|serveur|laptop/.test(c)) return { brut: "2442", amortissement: "28442" };
  if (/mobilier|meuble|bureau/.test(c)) return { brut: "2444", amortissement: "28444" };
  if (/transport|v[ée]hicule|camion|voiture|moto/.test(c)) return { brut: "245", amortissement: "2845" };
  if (/industri|machine|outil|[ée]quipement/.test(c)) return { brut: "241", amortissement: "2841" };
  if (/agencement|am[ée]nagement|installation/.test(c)) return { brut: "238", amortissement: "2838" };
  if (/b[aâ]timent|construction|immeuble/.test(c)) return { brut: "231", amortissement: "2831" };
  if (/logiciel/.test(c)) return { brut: "213", amortissement: "2813" };
  return { brut: "24", amortissement: "284" };
}

/** Valeur nette comptable en amortissement linéaire au jour de l'inventaire. */
export function valeurNette(i: Immobilisation, au: Date): { cumulAmortissements: number; vnc: number } {
  if (!i.dureeAns || i.dureeAns <= 0) return { cumulAmortissements: 0, vnc: i.valeur };
  const depart = i.dateMiseEnService ?? i.dateAcquisition;
  // Prorata au jour près, en années civiles (12 mois = 1 an exactement).
  const annees = Math.max(0, (au.getUTCFullYear() - depart.getUTCFullYear()) + (au.getUTCMonth() - depart.getUTCMonth()) / 12 + (au.getUTCDate() - depart.getUTCDate()) / 360);
  const base = Math.max(0, i.valeur - i.valeurResiduelle);
  const cumul = Math.min(base, Math.round((base * annees) / i.dureeAns));
  return { cumulAmortissements: cumul, vnc: Math.round(i.valeur - cumul) };
}

export type EcritureProposee = { libelle: string; lignes: { compte: string; intitule: string; debit: number; credit: number }[] };

export function rapprocherImmobilisations(fichier: Immobilisation[], comptages: Comptage[], dateInventaire: Date) {
  const parCode = new Map<string, Comptage[]>();
  for (const c of comptages) { const k = normaliserCode(c.code); { const _l = parCode.get(k); if (_l) _l.push(c); else parCode.set(k, [c]); }; }
  const actifs = fichier.filter((i) => i.statut !== "DISPOSED");
  const codesFichier = new Set(actifs.map((i) => normaliserCode(i.code)));

  const trouves: { immo: Immobilisation; comptage: Comptage; ecartLocalisation: boolean; vnc: number }[] = [];
  const manquants: { immo: Immobilisation; vnc: number; cumulAmortissements: number; ecriture: EcritureProposee }[] = [];
  const horsService: { immo: Immobilisation; comptage: Comptage; vnc: number }[] = [];

  for (const i of actifs) {
    const vus = parCode.get(normaliserCode(i.code));
    const { vnc, cumulAmortissements } = valeurNette(i, dateInventaire);
    if (!vus?.length) {
      const comptes = comptesImmobilisation(i.categorie);
      const lignes = [
        ...(cumulAmortissements > 0 ? [{ compte: comptes.amortissement, intitule: `Amortissements — ${i.libelle}`, debit: cumulAmortissements, credit: 0 }] : []),
        ...(vnc > 0 ? [{ compte: "812", intitule: "Valeur comptable des cessions et sorties d'immobilisations corporelles", debit: vnc, credit: 0 }] : []),
        { compte: comptes.brut, intitule: `${i.libelle} (${i.code})`, debit: 0, credit: i.valeur },
      ];
      manquants.push({ immo: i, vnc, cumulAmortissements, ecriture: { libelle: `Sortie du bien introuvable à l'inventaire : ${i.code}`, lignes } });
      continue;
    }
    const c = vus[0];
    const lieu = [c.site, c.emplacement].filter(Boolean).join(" / ");
    const ecartLocalisation = !!i.localisation && !!lieu && !lieu.toLowerCase().includes(i.localisation.toLowerCase()) && !i.localisation.toLowerCase().includes((c.emplacement ?? c.site ?? "").toLowerCase());
    trouves.push({ immo: i, comptage: c, ecartLocalisation, vnc });
    if (c.etat === "HORS_SERVICE" || c.etat === "A_REBUTER") horsService.push({ immo: i, comptage: c, vnc });
  }

  const nonInscrits = [...parCode.entries()].filter(([k]) => !codesFichier.has(k)).map(([, cs]) => cs[0]);
  const doublons = [...parCode.entries()].filter(([k, cs]) => codesFichier.has(k) && new Set(cs.map((c) => `${c.site}|${c.emplacement}`)).size > 1).map(([k, cs]) => ({ code: k, lieux: [...new Set(cs.map((c) => [c.site, c.emplacement].filter(Boolean).join(" / ")))] }));

  return {
    attendus: actifs.length, trouves, manquants, nonInscrits, horsService, doublons,
    tauxCouverture: actifs.length ? Math.round((trouves.length / actifs.length) * 1000) / 10 : null,
    valeurManquante: manquants.reduce((s, m) => s + m.vnc, 0),
    valeurHorsService: horsService.reduce((s, h) => s + h.vnc, 0),
  };
}

export type ArticleTheorique = { code: string; libelle: string; quantite: number; coutUnitaire: number; site?: string | null };

export function rapprocherStocks(theorique: ArticleTheorique[], comptages: Comptage[], doubleComptage: boolean) {
  const parCode = new Map<string, Comptage[]>();
  for (const c of comptages) { const k = normaliserCode(c.code); { const _l = parCode.get(k); if (_l) _l.push(c); else parCode.set(k, [c]); }; }
  const lignes = theorique.map((a) => {
    const cs = parCode.get(normaliserCode(a.code)) ?? [];
    const parEquipe = new Map<string, number>();
    for (const c of cs) parEquipe.set(c.equipe, (parEquipe.get(c.equipe) ?? 0) + c.quantite);
    const valeurs = [...parEquipe.values()];
    const recomptage = doubleComptage && (valeurs.length < 2 || new Set(valeurs.map((v) => Math.round(v * 1000))).size > 1);
    const compte = cs.length ? (doubleComptage && valeurs.length >= 2 && !recomptage ? valeurs[0] : Math.max(...valeurs)) : 0;
    const ecart = compte - a.quantite;
    return { ...a, compte, compteParEquipe: Object.fromEntries(parEquipe), ecart, valeurEcart: Math.round(ecart * a.coutUnitaire), nonCompte: cs.length === 0, recomptage: cs.length > 0 && recomptage };
  });
  const connus = new Set(theorique.map((a) => normaliserCode(a.code)));
  const horsListe = [...parCode.entries()].filter(([k]) => !connus.has(k)).map(([k, cs]) => ({ code: k, libelle: cs[0].libelle, quantite: cs.reduce((s, c) => s + c.quantite, 0) }));
  const valeurTheorique = theorique.reduce((s, a) => s + a.quantite * a.coutUnitaire, 0);
  const valeurComptee = lignes.reduce((s, l) => s + l.compte * l.coutUnitaire, 0);
  return {
    lignes, horsListe,
    valeurTheorique: Math.round(valeurTheorique), valeurComptee: Math.round(valeurComptee), ecartNet: Math.round(valeurComptee - valeurTheorique),
    manquantsValeur: lignes.filter((l) => l.ecart < 0).reduce((s, l) => s + l.valeurEcart, 0),
    excedentsValeur: lignes.filter((l) => l.ecart > 0).reduce((s, l) => s + l.valeurEcart, 0),
    aRecompter: lignes.filter((l) => l.recomptage).length,
    nonComptes: lignes.filter((l) => l.nonCompte).length,
  };
}

/** Liste théorique collée depuis un tableur : code ; libellé ; quantité ; coût unitaire [; site]. */
export function lireListeTheorique(texte: string): { articles: ArticleTheorique[]; rejets: number[] } {
  const articles: ArticleTheorique[] = []; const rejets: number[] = [];
  texte.split(/\r?\n/).forEach((ligne, i) => {
    if (!ligne.trim()) return;
    const c = ligne.split(/[;\t]/).map((x) => x.trim());
    const n = (x: string | undefined) => Number((x ?? "").replace(/\s/g, "").replace(",", "."));
    if (i === 0 && !Number.isFinite(n(c[2]))) return; // en-tête
    if (c.length < 4 || !c[0] || !Number.isFinite(n(c[2])) || !Number.isFinite(n(c[3]))) { rejets.push(i + 1); return; }
    articles.push({ code: c[0], libelle: c[1] || c[0], quantite: n(c[2]), coutUnitaire: n(c[3]), site: c[4] || null });
  });
  return { articles, rejets };
}
