import { prisma } from "@/lib/prisma";
import { douzeDerniersMois, type DonneesSentinelle } from "@/lib/fiscalite/sentinelle";

// Chargement, en quatre requêtes, des données de tout le portefeuille utilisées
// par la sentinelle fiscale et le détecteur de missions.

export type DossierPortefeuille = {
  clientId: string;
  nom: string;
  donnees: DonneesSentinelle;
  missionsActives: string[]; // types de mission non clôturés
};

type Ligne = { clientId: string; date: string; montant: number; creditCompte: string; debitCompte: string };

export async function chargerPortefeuille(cabinetId: string, aujourdHui = new Date()): Promise<DossierPortefeuille[]> {
  const mois = douzeDerniersMois(aujourdHui);
  const debut = `${mois[0]}-01`;

  const [clients, lignes, encaissements, declarations, missions] = await Promise.all([
    prisma.client.findMany({ where: { cabinetId, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, fiscalRegime: true, country: true, sector: true }, take: 1000 }),
    prisma.tpeJournal.findMany({
      where: { cabinetId, status: { not: "REJECTED" }, date: { gte: debut }, OR: [{ creditCompte: { startsWith: "70" } }, { debitCompte: "471000" }] },
      select: { clientId: true, date: true, montant: true, creditCompte: true, debitCompte: true },
      take: 50000,
    }),
    prisma.mobileMoneyTransaction.findMany({
      where: { cabinetId, type: "IN", transactionDate: { gte: new Date(`${debut}T00:00:00Z`) } },
      select: { clientId: true, amount: true, transactionDate: true },
      take: 50000,
    }),
    prisma.taxDeclaration.findMany({
      where: { cabinetId, OR: [{ period: { gte: mois[0] } }, { submittedDate: null }] },
      select: { clientId: true, type: true, period: true, dueDate: true, submittedDate: true, amount: true, status: true },
      take: 20000,
    }),
    prisma.mission.findMany({
      where: { cabinetId, status: { notIn: ["COMPLETED", "CANCELLED"] } },
      select: { clientId: true, type: true },
      take: 20000,
    }),
  ]);

  return clients.map((c: { id: string; companyName: string | null; firstName: string | null; lastName: string | null; fiscalRegime: DonneesSentinelle["regime"]; country: string; sector: string | null }) => {
    const ventesParMois: Record<string, number> = {};
    const attente: DonneesSentinelle["attente"] = [];
    for (const l of lignes as Ligne[]) {
      if (l.clientId !== c.id) continue;
      if (l.creditCompte.startsWith("70")) ventesParMois[l.date.slice(0, 7)] = (ventesParMois[l.date.slice(0, 7)] ?? 0) + l.montant;
      if (l.debitCompte === "471000") attente.push({ date: l.date, montant: l.montant });
    }
    const encaissementsMobileParMois: Record<string, number> = {};
    for (const e of encaissements as { clientId: string; amount: number; transactionDate: Date }[]) {
      if (e.clientId !== c.id) continue;
      const m = new Date(e.transactionDate).toISOString().slice(0, 7);
      encaissementsMobileParMois[m] = (encaissementsMobileParMois[m] ?? 0) + e.amount;
    }
    const decl = (declarations as { clientId: string; type: string; period: string; dueDate: Date; submittedDate: Date | null; amount: number | null; status: string }[])
      .filter((d) => d.clientId === c.id)
      .map((d) => ({ type: d.type, periode: d.period, echeance: new Date(d.dueDate), deposee: !!d.submittedDate || d.status === "SUBMITTED" || d.status === "VALIDATED", montant: d.amount }));
    return {
      clientId: c.id,
      nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(),
      donnees: {
        aujourdHui, regime: c.fiscalRegime, pays: c.country, activiteServices: /service|conseil|prestation|consult/i.test(c.sector ?? ""),
        ventesParMois, encaissementsMobileParMois, declarations: decl, attente,
      },
      missionsActives: (missions as { clientId: string; type: string }[]).filter((m) => m.clientId === c.id).map((m) => m.type),
    };
  });
}
