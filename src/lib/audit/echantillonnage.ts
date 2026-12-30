// Échantillonnage en audit (ISA 530) : taille d'échantillon, tirage reproductible, évaluation.
// - Échantillonnage en unités monétaires (tests de détail) : loi de Poisson, borne de Stringer.
// - Échantillonnage par attributs (tests des contrôles) : loi binomiale.
// Les calculs sont exacts (pas de table recopiée) ; le choix des paramètres reste celui de l'auditeur.

// ── Fonctions statistiques ───────────────────────────────────────────────────

function logGamma(x: number): number {
  // Approximation de Lanczos (g = 7, n = 9), précision ~1e-15.
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Gamma incomplète régularisée supérieure Q(a, x). */
function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {
    let somme = 1 / a, terme = 1 / a;
    for (let n = 1; n < 500; n++) { terme *= x / (a + n); somme += terme; if (Math.abs(terme) < Math.abs(somme) * 1e-15) break; }
    return 1 - somme * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

/** P(X ≤ k) pour X suivant une loi de Poisson de paramètre λ (k réel ≥ 0 : interpolation par la loi gamma). */
export const poissonCdf = (k: number, lambda: number) => gammaQ(k + 1, lambda);

/** Facteur de fiabilité : λ tel que P(X ≤ k) = 1 − confiance. Pour k = 0 et 95 % : 2,996. */
export function facteurFiabilite(k: number, confiance: number): number {
  let bas = 0, haut = 50 + 10 * k;
  for (let i = 0; i < 200; i++) { const m = (bas + haut) / 2; if (poissonCdf(k, m) > 1 - confiance) bas = m; else haut = m; }
  return (bas + haut) / 2;
}

function binomCdf(k: number, n: number, p: number): number {
  if (p <= 0) return 1;
  if (p >= 1) return k >= n ? 1 : 0;
  let s = 0;
  for (let i = 0; i <= Math.min(k, n); i++) s += Math.exp(logGamma(n + 1) - logGamma(i + 1) - logGamma(n - i + 1) + i * Math.log(p) + (n - i) * Math.log(1 - p));
  return Math.min(1, s);
}

// ── Taille d'échantillon ────────────────────────────────────────────────────

export type ParamsMonetaire = { valeurPopulation: number; anomalieTolerable: number; anomalieAttendue: number; confiance: number };

/** Taille d'un échantillon en unités monétaires : plus petit n tel que la borne supérieure attendue reste sous l'anomalie tolérable. */
export function tailleMonetaire(p: ParamsMonetaire): { taille: number; intervalle: number; facteur: number } | { erreur: string } {
  if (!(p.valeurPopulation > 0) || !(p.anomalieTolerable > 0)) return { erreur: "Valeur de la population et anomalie tolérable doivent être positives." };
  if (p.anomalieAttendue < 0 || p.anomalieAttendue >= p.anomalieTolerable) return { erreur: "L'anomalie attendue doit être inférieure à l'anomalie tolérable." };
  if (!(p.confiance > 0.5 && p.confiance < 1)) return { erreur: "Niveau de confiance entre 50 % et 99,9 %." };
  if (p.anomalieTolerable >= p.valeurPopulation) return { taille: 1, intervalle: p.valeurPopulation, facteur: facteurFiabilite(0, p.confiance) };
  for (let n = 1; n <= 20000; n++) {
    const k = (p.anomalieAttendue * n) / p.valeurPopulation;
    if (facteurFiabilite(k, p.confiance) <= (p.anomalieTolerable * n) / p.valeurPopulation) return { taille: n, intervalle: p.valeurPopulation / n, facteur: facteurFiabilite(k, p.confiance) };
  }
  return { erreur: "Échantillon supérieur à 20 000 éléments : revoir les paramètres." };
}

export type ParamsAttributs = { tauxTolerable: number; tauxAttendu: number; confiance: number; population?: number };

/** Taille d'un échantillon par attributs (tests des contrôles). 95 %, 5 % tolérés, 0 attendu : 59. */
export function tailleAttributs(p: ParamsAttributs): { taille: number; deviationsAdmises: number } | { erreur: string } {
  if (!(p.tauxTolerable > 0 && p.tauxTolerable < 1)) return { erreur: "Taux de déviation tolérable entre 0 et 100 %." };
  if (p.tauxAttendu < 0 || p.tauxAttendu >= p.tauxTolerable) return { erreur: "Le taux attendu doit être inférieur au taux tolérable." };
  for (let n = 1; n <= 5000; n++) {
    const k = Math.floor(n * p.tauxAttendu + 1e-9);
    if (binomCdf(k, n, p.tauxTolerable) <= 1 - p.confiance) return { taille: p.population ? Math.min(n, p.population) : n, deviationsAdmises: k };
  }
  return { erreur: "Échantillon supérieur à 5 000 : revoir les paramètres." };
}

// ── Tirage reproductible ────────────────────────────────────────────────────

/** Générateur pseudo-aléatoire déterministe : la même graine redonne le même tirage (piste d'audit). */
export function generateur(graine: number) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type Element = { ref: string; montant: number };

export function tirageAleatoire(n: number, taille: number, graine: number): number[] {
  const alea = generateur(graine), idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx.slice(0, Math.min(taille, n)).sort((a, b) => a - b);
}

export function tirageSystematique(n: number, taille: number, graine: number): number[] {
  if (taille >= n) return Array.from({ length: n }, (_, i) => i);
  const pas = n / taille, depart = generateur(graine)() * pas;
  return Array.from({ length: taille }, (_, j) => Math.floor(depart + j * pas));
}

/** Tirage en unités monétaires : point de départ aléatoire, puis un point tous les « intervalle » francs. */
export function tirageMonetaire(elements: Element[], taille: number, graine: number) {
  const positifs = elements.map((e, i) => ({ ...e, i, v: Math.abs(e.montant) })).filter((e) => e.v > 0);
  const total = positifs.reduce((s, e) => s + e.v, 0);
  if (!total || taille <= 0) return { intervalle: 0, depart: 0, selection: [] as { ref: string; montant: number; index: number; cle: boolean }[] };
  const intervalle = total / taille, depart = generateur(graine)() * intervalle;
  const selection: { ref: string; montant: number; index: number; cle: boolean }[] = [];
  let cumul = 0, prochain = depart;
  for (const e of positifs) {
    const fin = cumul + e.v;
    if (prochain < fin) {
      selection.push({ ref: e.ref, montant: e.montant, index: e.i, cle: e.v >= intervalle });
      while (prochain < fin) prochain += intervalle;
    }
    cumul = fin;
  }
  return { intervalle, depart, selection };
}

// ── Évaluation ──────────────────────────────────────────────────────────────

export type AnomalieEchantillon = { ref: string; valeurComptable: number; valeurAuditee: number };

/** Évaluation en unités monétaires : anomalie extrapolée et borne supérieure (Stringer). */
export function evaluerMonetaire(o: { anomalies: AnomalieEchantillon[]; intervalle: number; confiance: number; anomalieTolerable: number }) {
  const exactes = o.anomalies.filter((a) => Math.abs(a.valeurComptable) >= o.intervalle).reduce((s, a) => s + (a.valeurComptable - a.valeurAuditee), 0);
  const taux = o.anomalies.filter((a) => Math.abs(a.valeurComptable) < o.intervalle && a.valeurComptable !== 0)
    .map((a) => Math.min(1, Math.max(0, (a.valeurComptable - a.valeurAuditee) / a.valeurComptable))).sort((a, b) => b - a);
  const extrapolee = taux.reduce((s, t) => s + t * o.intervalle, 0) + exactes;
  const base = facteurFiabilite(0, o.confiance) * o.intervalle;
  const increments = taux.reduce((s, t, i) => s + t * (facteurFiabilite(i + 1, o.confiance) - facteurFiabilite(i, o.confiance)) * o.intervalle, 0);
  const borne = base + increments + exactes;
  return { extrapolee: Math.round(extrapolee), precisionBase: Math.round(base), borneSuperieure: Math.round(borne), acceptable: borne <= o.anomalieTolerable };
}

/** Évaluation par attributs : taux de déviation maximal au niveau de confiance retenu. */
export function evaluerAttributs(o: { taille: number; deviations: number; confiance: number; tauxTolerable: number }) {
  let bas = 0, haut = 1;
  for (let i = 0; i < 100; i++) { const m = (bas + haut) / 2; if (binomCdf(o.deviations, o.taille, m) > 1 - o.confiance) bas = m; else haut = m; }
  const taux = (bas + haut) / 2;
  return { tauxObserve: o.taille ? o.deviations / o.taille : 0, tauxMaximal: taux, acceptable: taux <= o.tauxTolerable };
}
