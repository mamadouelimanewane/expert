// Tableau de charge : heures restantes sur les missions à échéance dans les semaines à venir, rapportées à la
// capacité de chaque collaborateur (heures hebdomadaires moins congés validés). Propose des réaffectations.

export type MissionCharge = { id: string; titre: string; client: string; responsableId: string | null; echeance: Date | null; heuresPrevues: number; heuresPassees: number };
export type Membre = { id: string; nom: string; heuresHebdo: number; joursConge: number };

export function tableauCharge(o: { membres: Membre[]; missions: MissionCharge[]; semaines: number; maintenant: Date }) {
  const fin = new Date(o.maintenant.getTime() + o.semaines * 7 * 86_400_000);
  const dansPeriode = o.missions.filter((m) => m.echeance && m.echeance <= fin);
  const reste = (m: MissionCharge) => Math.max(0, m.heuresPrevues - m.heuresPassees);
  const lignes = o.membres.map((u) => {
    const capacite = Math.max(0, u.heuresHebdo * o.semaines - (u.heuresHebdo / 5) * u.joursConge);
    const missions = dansPeriode.filter((m) => m.responsableId === u.id).sort((a, b) => a.echeance!.getTime() - b.echeance!.getTime());
    const charge = missions.reduce((t, m) => t + reste(m), 0);
    return { ...u, capacite: Math.round(capacite), charge: Math.round(charge), taux: capacite ? Math.round((charge / capacite) * 100) : charge ? 999 : 0, missions: missions.map((m) => ({ ...m, reste: Math.round(reste(m)) })) };
  });
  const sansResponsable = dansPeriode.filter((m) => !m.responsableId || !o.membres.some((u) => u.id === m.responsableId)).map((m) => ({ ...m, reste: Math.round(reste(m)) }));
  const enRetard = dansPeriode.filter((m) => m.echeance! < o.maintenant && reste(m) > 0).length;
  // Réaffectations : de la personne la plus chargée (> 100 %) vers la moins chargée, mission la plus proche d'abord.
  const propositions: { missionId: string; titre: string; de: string; vers: string; heures: number }[] = [];
  const simul = lignes.map((l) => ({ id: l.id, nom: l.nom, capacite: l.capacite, charge: l.charge, missions: [...l.missions] }));
  for (let i = 0; i < 20; i++) {
    const surcharge = simul.filter((l) => l.capacite && l.charge > l.capacite).sort((a, b) => b.charge / b.capacite - a.charge / a.capacite)[0];
    const libre = simul.filter((l) => l.capacite && l.charge < l.capacite * 0.8).sort((a, b) => a.charge / a.capacite - b.charge / b.capacite)[0];
    if (!surcharge || !libre) break;
    const m = surcharge.missions.find((x) => x.reste > 0 && libre.charge + x.reste <= libre.capacite);
    if (!m) break;
    propositions.push({ missionId: m.id, titre: `${m.titre} (${m.client})`, de: surcharge.nom, vers: libre.nom, heures: m.reste });
    surcharge.charge -= m.reste; libre.charge += m.reste; surcharge.missions = surcharge.missions.filter((x) => x.id !== m.id);
  }
  return { lignes, sansResponsable, enRetard, propositions };
}

/** Jours ouvrés (lundi à vendredi) d'un congé compris dans la période. */
export function joursOuvresDans(debut: Date, fin: Date, periodeDebut: Date, periodeFin: Date) {
  let n = 0;
  const d = new Date(Math.max(debut.getTime(), periodeDebut.getTime()));
  const f = new Date(Math.min(fin.getTime(), periodeFin.getTime()));
  for (let x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x <= f; x = new Date(x.getTime() + 86_400_000)) if (x.getUTCDay() !== 0 && x.getUTCDay() !== 6) n++;
  return n;
}
