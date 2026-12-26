// Annonces dans l'application et avis de satisfaction : règles pures.

export type AnnonceRegle = { cible: string; cabinetCible: string | null; debut: Date; fin: Date | null; active: boolean };
export type ProfilCabinet = { id: string; essai: boolean; offre: string; payant: boolean };

/** L'annonce doit-elle s'afficher pour ce cabinet maintenant ? */
export function annonceVisible(a: AnnonceRegle, c: ProfilCabinet, maintenant = new Date()): boolean {
  if (!a.active || a.debut > maintenant || (a.fin && a.fin <= maintenant)) return false;
  switch (a.cible) {
    case "TOUS": return true;
    case "ESSAIS": return c.essai;
    case "GRATUIT": return !c.essai && c.offre === "GRATUIT";
    case "PAYANTS": return c.payant;
    case "CABINET": return a.cabinetCible === c.id;
    default: return false;
  }
}

export const DELAI_PREMIER_AVIS_JOURS = 30;
export const INTERVALLE_AVIS_JOURS = 180;

/** Demander un avis à l'administrateur ? Après 30 jours d'utilisation, puis tous les 6 mois. */
export function avisADemander(role: string, cabinetCreeLe: Date, dernierAvis: Date | null, maintenant = new Date()): boolean {
  if (role !== "ADMIN") return false;
  if (maintenant.getTime() - cabinetCreeLe.getTime() < DELAI_PREMIER_AVIS_JOURS * 86_400_000) return false;
  return !dernierAvis || maintenant.getTime() - dernierAvis.getTime() > INTERVALLE_AVIS_JOURS * 86_400_000;
}

/** Score NPS : % de promoteurs (9-10) moins % de détracteurs (0-6), de -100 à 100. */
export function scoreNps(notes: number[]): { score: number | null; promoteurs: number; passifs: number; detracteurs: number } {
  const promoteurs = notes.filter((n) => n >= 9).length, detracteurs = notes.filter((n) => n <= 6).length;
  const passifs = notes.length - promoteurs - detracteurs;
  return { score: notes.length ? Math.round(((promoteurs - detracteurs) / notes.length) * 100) : null, promoteurs, passifs, detracteurs };
}
