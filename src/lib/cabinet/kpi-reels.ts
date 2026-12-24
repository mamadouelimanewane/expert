// Indicateurs de direction calculés sur les données réelles du cabinet (factures, temps, missions).
import type { KPICabinet } from "@/lib/ohada/kpi-direction-cabinet";

export type FactureK = { total: number; status: string; issueDate: Date; paidDate: Date | null };
export type TempsK = { duration: number; status: string; date: Date; userNom: string; costRate: number | null; tauxFacturation: number | null };
export type MissionK = { status: string; deadline: Date | null; startDate: Date; updatedAt: Date };

const jours = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 86_400_000;
const moy = (l: number[]) => (l.length ? Math.round(l.reduce((t, x) => t + x, 0) / l.length) : 0);

export function kpisReels(p: { debut: Date; fin: Date; libelle: string; factures: FactureK[]; temps: TempsK[]; missions: MissionK[]; maintenant?: Date }): KPICabinet & { couverture: { heuresSansTaux: number; heuresSansCout: number; heures: number } } {
  const now = p.maintenant ?? new Date();
  const dans = (d: Date | null) => !!d && d >= p.debut && d < p.fin;
  const valides = p.factures.filter((f) => f.status !== "DRAFT" && f.status !== "CANCELLED");
  const emises = valides.filter((f) => dans(f.issueDate));
  const payees = valides.filter((f) => f.status === "PAID" && dans(f.paidDate));
  const factureEmises = Math.round(emises.reduce((t, f) => t + f.total, 0));
  const factureEncaissees = Math.round(payees.reduce((t, f) => t + f.total, 0));
  const enCours = Math.round(valides.filter((f) => f.status === "SENT" || f.status === "OVERDUE").reduce((t, f) => t + f.total, 0));
  // Travaux en cours : temps non encore facturé, valorisé au taux de facturation de la mission.
  const nonFactures = p.temps.filter((t) => t.status !== "INVOICED" && t.date < p.fin);
  const parCollab = new Map<string, number>();
  for (const t of nonFactures) parCollab.set(t.userNom, (parCollab.get(t.userNom) ?? 0) + t.duration * (t.tauxFacturation ?? 0));
  const wip = Math.round([...parCollab.values()].reduce((a, b) => a + b, 0));
  const tempsPeriode = p.temps.filter((t) => dans(t.date));
  const cout = tempsPeriode.reduce((s, t) => s + t.duration * (t.costRate ?? 0), 0);
  const heuresSansCout = tempsPeriode.filter((t) => t.costRate == null).reduce((s, t) => s + t.duration, 0);
  const heuresSansTaux = nonFactures.filter((t) => t.tauxFacturation == null).reduce((s, t) => s + t.duration, 0);
  const actives = p.missions.filter((m) => m.status === "IN_PROGRESS" || m.status === "PENDING_REVIEW");
  const enRetard = actives.filter((m) => m.deadline && m.deadline < now);
  const terminees = p.missions.filter((m) => m.status === "COMPLETED" && dans(m.updatedAt));
  const alertes: KPICabinet["alertes"] = [];
  if (heuresSansCout > 0) alertes.push({ niveau: "INFO", message: `${Math.round(heuresSansCout)} h saisies sans coût horaire du collaborateur : la marge est surestimée.` });
  if (heuresSansTaux > 0) alertes.push({ niveau: "INFO", message: `${Math.round(heuresSansTaux)} h non facturées sur des missions sans taux horaire : non valorisées dans les travaux en cours.` });
  if (enRetard.length) alertes.push({ niveau: "WARNING", message: `${enRetard.length} mission(s) en cours ont dépassé leur échéance.` });
  return {
    periode: p.libelle,
    factureEmises_XOF: factureEmises, factureEncaissees_XOF: factureEncaissees, enCoursRecouvrement_XOF: enCours,
    tauxRecouvrement_pct: factureEmises ? Math.round((factureEncaissees / factureEmises) * 1000) / 10 : 0,
    wip_XOF: wip,
    wipParCollaborateur: [...parCollab.entries()].sort((a, b) => b[1] - a[1]).map(([nom, w]) => ({ nom, wip_XOF: Math.round(w), objectif_XOF: 0 })),
    nbMissionsActives: actives.length, nbMissionsEnRetard: enRetard.length,
    margeGlobaleMissions_pct: factureEmises ? Math.round(((factureEmises - cout) / factureEmises) * 1000) / 10 : 0,
    delaiMoyenRecouvrement_jours: moy(payees.map((f) => jours(f.issueDate, f.paidDate!))),
    delaiMoyenProduction_jours: moy(terminees.map((m) => jours(m.startDate, m.updatedAt))),
    alertes,
    couverture: { heuresSansTaux: Math.round(heuresSansTaux), heuresSansCout: Math.round(heuresSansCout), heures: Math.round(tempsPeriode.reduce((s, t) => s + t.duration, 0)) },
  };
}
