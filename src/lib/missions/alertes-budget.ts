import { prismaSystem } from "@/lib/prisma";

// Alertes de budget des missions : quand les heures saisies atteignent 80 %
// puis 100 % des heures prévues, le responsable de la mission (et, au
// dépassement, les administrateurs du cabinet) sont prévenus une seule fois
// par seuil. Si des temps sont retirés, le seuil redescend.

export const SEUILS_BUDGET = [80, 100] as const;
const EN_COURS = ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] as const;

/** Seuil atteint (0, 80 ou 100) pour des heures consommées sur des heures prévues. */
export function niveauBudget(consommees: number, prevues: number | null | undefined): 0 | 80 | 100 {
  if (!prevues || prevues <= 0) return 0;
  const pct = (consommees / prevues) * 100;
  return pct >= 100 ? 100 : pct >= 80 ? 80 : 0;
}

/** Faut-il prévenir ? Seulement en montant au-dessus du dernier seuil signalé. */
export function alerteAEnvoyer(niveau: number, dejaSignale: number): boolean { return niveau > dejaSignale; }

export async function alertesBudgetMissions() {
  const missions = await prismaSystem.mission.findMany({
    where: { status: { in: [...EN_COURS] }, estimatedHours: { gt: 0 } },
    select: { id: true, cabinetId: true, title: true, estimatedHours: true, alerteBudgetNiveau: true, assignedToId: true, client: { select: { companyName: true, firstName: true, lastName: true } } },
    take: 5000,
  });
  if (!missions.length) return { verifiees: 0, alertes: 0 };
  const temps = await prismaSystem.timeEntry.groupBy({ by: ["missionId"], where: { missionId: { in: missions.map((m) => m.id) } }, _sum: { duration: true } });
  const heures = new Map(temps.map((t) => [t.missionId, t._sum.duration ?? 0]));
  let alertes = 0;
  for (const m of missions) {
    const h = heures.get(m.id) ?? 0;
    const niveau = niveauBudget(h, m.estimatedHours);
    if (niveau === m.alerteBudgetNiveau) continue;
    await prismaSystem.mission.update({ where: { id: m.id }, data: { alerteBudgetNiveau: niveau } });
    if (!alerteAEnvoyer(niveau, m.alerteBudgetNiveau) || !m.cabinetId) continue;
    const client = m.client.companyName || `${m.client.firstName ?? ""} ${m.client.lastName ?? ""}`.trim();
    const texte = `${Math.round(h * 10) / 10} h saisies sur ${m.estimatedHours} h prévues (${Math.round((h / m.estimatedHours!) * 100)} %) pour « ${m.title} » (${client}).${niveau === 100 ? " Le budget est dépassé : à revoir avec le client (avenant) ou à justifier." : " Le budget sera bientôt atteint."}`;
    const dest = new Set<string>();
    if (m.assignedToId) dest.add(m.assignedToId);
    if (niveau === 100) for (const a of await prismaSystem.user.findMany({ where: { cabinetId: m.cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })) dest.add(a.id);
    if (!dest.size) continue;
    await prismaSystem.notification.createMany({ data: [...dest].map((userId) => ({ cabinetId: m.cabinetId!, userId, type: niveau === 100 ? "WARNING" as const : "INFO" as const, title: niveau === 100 ? "Budget de mission dépassé" : "Budget de mission à 80 %", message: texte, lien: `/missions/${m.id}` })) }).catch(() => undefined);
    alertes++;
  }
  return { verifiees: missions.length, alertes };
}
