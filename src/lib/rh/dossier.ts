// Dossier du collaborateur : note d'évaluation pondérée, compétences, formation, parcours, alertes de documents. Fonctions pures.
import type { ParametresRH } from "./parametres";

export type NoteCritere = { cle: string; libelle: string; poids: number; note: number | null; commentaire?: string };
export type ObjectifEval = { libelle: string; atteinte: number | null; commentaire?: string };

/** Grille vierge à partir des critères paramétrés. */
export function grilleVierge(p: ParametresRH): NoteCritere[] {
  return p.criteresEvaluation.map((c) => ({ cle: c.cle, libelle: c.libelle, poids: c.poids, note: null }));
}

/** Note globale pondérée, ramenée à l'échelle du cabinet ; null si aucun critère noté. */
export function noteGlobale(criteres: NoteCritere[]) {
  const notes = criteres.filter((c) => c.note != null && c.poids > 0);
  const poids = notes.reduce((s, c) => s + c.poids, 0);
  if (!poids) return null;
  return Math.round((notes.reduce((s, c) => s + (c.note as number) * c.poids, 0) / poids) * 100) / 100;
}

/** Atteinte moyenne des objectifs (en %), null si aucun n'est évalué. */
export function atteinteObjectifs(objectifs: ObjectifEval[]) {
  const o = objectifs.filter((x) => x.atteinte != null);
  return o.length ? Math.round(o.reduce((s, x) => s + (x.atteinte as number), 0) / o.length) : null;
}

/** Écarts entre niveau actuel et niveau visé, triés par importance : base du plan de formation. */
export function ecartsCompetences(p: ParametresRH, actuels: Record<string, number>, cibles: Record<string, number>) {
  return p.referentielCompetences
    .map((c) => ({ ...c, actuel: actuels[c.code] ?? 0, cible: cibles[c.code] ?? null }))
    .filter((c) => c.cible != null && c.cible > c.actuel)
    .map((c) => ({ ...c, ecart: (c.cible as number) - c.actuel }))
    .sort((a, b) => b.ecart - a.ecart);
}

/** Heures de formation réalisées sur une année civile, face à l'objectif éventuel du cabinet. */
export function bilanFormation(p: ParametresRH, formations: { statut: string; heures: number; cout: number; fin: Date | null; debut: Date | null }[], annee: number) {
  const dansAnnee = formations.filter((f) => { const d = f.fin ?? f.debut; return d && d.getUTCFullYear() === annee; });
  const realisees = dansAnnee.filter((f) => f.statut === "REALISEE");
  const heures = realisees.reduce((s, f) => s + f.heures, 0);
  return { heures, cout: realisees.reduce((s, f) => s + f.cout, 0), prevues: dansAnnee.filter((f) => ["PLANIFIEE", "DEMANDEE"].includes(f.statut)).reduce((s, f) => s + f.heures, 0), objectif: p.heuresFormationAnnuelles, atteinte: p.heuresFormationAnnuelles ? Math.round((heures / p.heuresFormationAnnuelles) * 100) : null };
}

export type Parcours = Record<"ARRIVEE" | "DEPART", Record<string, { le: string; par: string }>>;

/** Avancement d'un parcours d'arrivée ou de départ. */
export function avancementParcours(liste: { id: string; libelle: string }[], fait: Record<string, { le: string; par: string }> | undefined) {
  const n = liste.filter((i) => fait?.[i.id]).length;
  return { faits: n, total: liste.length, pct: liste.length ? Math.round((n / liste.length) * 100) : 100, restants: liste.filter((i) => !fait?.[i.id]).map((i) => i.libelle) };
}

/** Documents expirés ou expirant bientôt. */
export function documentsAExpiration(docs: { titre: string; dateExpiration: Date | null }[], jours: number, aujourdhui = new Date()) {
  return docs.filter((d) => d.dateExpiration).map((d) => ({ titre: d.titre, jours: Math.ceil(((d.dateExpiration as Date).getTime() - aujourdhui.getTime()) / 86400000) })).filter((d) => d.jours <= jours).sort((a, b) => a.jours - b.jours);
}

/** Indicateurs de l'effectif sur une année : entrées, sorties, rotation, ancienneté moyenne, absentéisme. */
export function indicateursEffectif(salaries: { dateEmbauche: Date | null; dateSortie: Date | null }[], joursAbsence: number, joursOuvrablesAn: number, annee: number) {
  const debut = new Date(Date.UTC(annee, 0, 1)), fin = new Date(Date.UTC(annee, 11, 31, 23, 59));
  const present = (s: { dateEmbauche: Date | null; dateSortie: Date | null }, d: Date) => (!s.dateEmbauche || s.dateEmbauche <= d) && (!s.dateSortie || s.dateSortie > d);
  const debutEff = salaries.filter((s) => present(s, debut)).length, finEff = salaries.filter((s) => present(s, fin)).length;
  const entrees = salaries.filter((s) => s.dateEmbauche && s.dateEmbauche >= debut && s.dateEmbauche <= fin).length;
  const sorties = salaries.filter((s) => s.dateSortie && s.dateSortie >= debut && s.dateSortie <= fin).length;
  const moyen = (debutEff + finEff) / 2;
  const actifs = salaries.filter((s) => present(s, new Date(Math.min(Date.now(), fin.getTime()))) && s.dateEmbauche);
  const anciennete = actifs.length ? actifs.reduce((t, s) => t + (Math.min(Date.now(), fin.getTime()) - (s.dateEmbauche as Date).getTime()) / (365.25 * 86400000), 0) / actifs.length : null;
  return {
    effectifDebut: debutEff, effectifFin: finEff, entrees, sorties,
    rotation: moyen ? Math.round(((entrees + sorties) / 2 / moyen) * 1000) / 10 : null,
    ancienneteMoyenne: anciennete == null ? null : Math.round(anciennete * 10) / 10,
    absenteisme: moyen && joursOuvrablesAn ? Math.round((joursAbsence / (moyen * joursOuvrablesAn)) * 1000) / 10 : null,
  };
}
