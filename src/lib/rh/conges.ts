// Congés et absences : jours décomptés, soldes, chevauchements, périodes bloquées. Fonctions pures.
import type { ParametresRH } from "./parametres";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const jourUTC = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`);

/** Jours ouvrables entre deux dates incluses (jours de la semaine paramétrés, jours fériés exclus). Demi-journées possibles. */
export function joursDecomptes(debut: string, fin: string, p: Pick<ParametresRH, "joursOuvrables" | "joursFeries">, demiJourneeDebut = false, demiJourneeFin = false) {
  const d = jourUTC(debut), f = jourUTC(fin);
  if (f < d) return 0;
  const feries = new Set(p.joursFeries);
  let n = 0;
  for (let x = new Date(d); x <= f; x.setUTCDate(x.getUTCDate() + 1)) {
    if (p.joursOuvrables.includes(x.getUTCDay()) && !feries.has(iso(x))) n++;
  }
  const ouvrable = (s: string) => p.joursOuvrables.includes(jourUTC(s).getUTCDay()) && !feries.has(s.slice(0, 10));
  if (demiJourneeDebut && ouvrable(debut)) n -= 0.5;
  if (demiJourneeFin && ouvrable(fin) && (iso(d) !== iso(f) || !demiJourneeDebut)) n -= 0.5;
  return Math.max(0, n);
}

/** Mois de service complets entre deux dates. */
export function moisComplets(depuis: Date, jusqua: Date) {
  if (jusqua <= depuis) return 0;
  let m = (jusqua.getUTCFullYear() - depuis.getUTCFullYear()) * 12 + jusqua.getUTCMonth() - depuis.getUTCMonth();
  if (jusqua.getUTCDate() < depuis.getUTCDate()) m--;
  return Math.max(0, m);
}

export type Demande = { id?: string; userId: string; type: string; debut: string | Date; fin: string | Date; jours: number; statut: string };

/** Solde de congés payés : solde initial + acquis depuis le début du compteur − pris (demandes validées décomptées). */
export function soldeConges(p: ParametresRH, salarie: { soldeCongesInitial: number; dateEmbauche: Date | null; dateSortie?: Date | null }, demandes: Demande[], aujourdhui = new Date()) {
  const debutCompteur = p.debutCompteurConges ? jourUTC(p.debutCompteurConges) : new Date(Date.UTC(aujourdhui.getUTCFullYear(), 0, 1));
  const depuis = salarie.dateEmbauche && salarie.dateEmbauche > debutCompteur ? salarie.dateEmbauche : debutCompteur;
  const jusqua = salarie.dateSortie && salarie.dateSortie < aujourdhui ? salarie.dateSortie : aujourdhui;
  const taux = p.joursCongesParMois ?? 0;
  const acquis = Math.round((salarie.soldeCongesInitial + taux * moisComplets(depuis, jusqua)) * 10) / 10;
  const decomptes = new Set(p.typesAbsence.filter((t) => t.decompteConges).map((t) => t.code));
  const borne = iso(debutCompteur);
  const pris = demandes.filter((d) => d.statut === "VALIDEE" && decomptes.has(d.type) && iso(new Date(d.debut)) >= borne).reduce((s, d) => s + d.jours, 0);
  const enAttente = demandes.filter((d) => d.statut === "DEMANDEE" && decomptes.has(d.type)).reduce((s, d) => s + d.jours, 0);
  return { acquis, pris, enAttente, solde: Math.round((acquis - pris) * 10) / 10, tauxManquant: p.joursCongesParMois == null };
}

/** Contrôles d'une demande : dates, chevauchement avec une autre demande, période bloquée, solde insuffisant. */
export function controlerDemande(p: ParametresRH, demande: Demande, autres: Demande[], solde: number | null) {
  const erreurs: string[] = [], alertes: string[] = [];
  const d = iso(new Date(demande.debut)), f = iso(new Date(demande.fin));
  if (f < d) erreurs.push("La date de fin précède la date de début.");
  if (demande.jours <= 0) erreurs.push("La période ne contient aucun jour ouvrable.");
  if (!p.typesAbsence.some((t) => t.code === demande.type)) erreurs.push("Type d'absence inconnu.");
  const chevauche = autres.find((a) => a.id !== demande.id && a.userId === demande.userId && ["DEMANDEE", "VALIDEE"].includes(a.statut) && iso(new Date(a.debut)) <= f && iso(new Date(a.fin)) >= d);
  if (chevauche) erreurs.push("Une autre demande couvre déjà une partie de cette période.");
  for (const b of p.periodesBloquees) if (b.debut <= f && b.fin >= d) alertes.push(`Période bloquée par le cabinet (${b.motif || `${b.debut} au ${b.fin}`}) : à justifier auprès du valideur.`);
  const type = p.typesAbsence.find((t) => t.code === demande.type);
  if (type?.decompteConges && solde != null && demande.jours > solde) alertes.push(`Solde insuffisant : ${solde} jour(s) disponible(s) pour ${demande.jours} demandé(s).`);
  if (type?.justificatif) alertes.push("Justificatif à fournir.");
  return { erreurs, alertes };
}
