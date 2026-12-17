import { prismaSystem } from "@/lib/prisma";
import { creerFactureSysteme } from "./numerotation";
import { avancerEcheance, libellePeriode, type Frequence } from "@/lib/propositions/regles";

/**
 * Génère les factures dues des abonnements actifs (en brouillon : le cabinet
 * relit puis émet). Rattrape au plus 3 échéances par abonnement et par passage.
 */
export async function genererFacturesRecurrentes(maintenant = new Date(), cabinetId?: string) {
  const dues = await prismaSystem.facturationRecurrente.findMany({
    where: { actif: true, prochaineDate: { lte: maintenant }, ...(cabinetId ? { cabinetId } : {}) },
    take: 2000,
  });
  let factures = 0;
  const erreurs: string[] = [];
  for (const r of dues) {
    if (!r.cabinetId) continue;
    let etat = { prochaineDate: r.prochaineDate, montantHT: r.montantHT, dateAnniversaire: r.dateAnniversaire };
    let derniere: string | null = r.derniereFactureId;
    try {
      for (let i = 0; i < 3 && etat.prochaineDate <= maintenant; i++) {
        const tva = Math.round((etat.montantHT * r.tauxTVA) / 100);
        const echeance = new Date(etat.prochaineDate.getTime() + 15 * 86_400_000);
        const f = await creerFactureSysteme({
          clientId: r.clientId, issueDate: etat.prochaineDate, dueDate: echeance, status: "DRAFT",
          subtotal: etat.montantHT, taxRate: r.tauxTVA, taxAmount: tva, total: etat.montantHT + tva,
          notes: `Abonnement — ${r.libelle} — ${libellePeriode(etat.prochaineDate, r.frequence as Frequence)}`,
          lines: [{ designation: `${r.libelle} — ${libellePeriode(etat.prochaineDate, r.frequence as Frequence)}`, quantity: 1, unitPrice: etat.montantHT, amount: etat.montantHT }],
        }, r.cabinetId);
        derniere = f.id;
        factures++;
        const s = avancerEcheance({ prochaineDate: etat.prochaineDate, frequence: r.frequence as Frequence, montantHT: etat.montantHT, revalorisationPct: r.revalorisationPct, dateAnniversaire: etat.dateAnniversaire });
        etat = { prochaineDate: s.prochaineDate, montantHT: s.montantHT, dateAnniversaire: s.dateAnniversaire };
        // Avancé après chaque facture : un échec plus loin ne la refacturera pas.
        await prismaSystem.facturationRecurrente.update({ where: { id: r.id }, data: { ...etat, derniereFactureId: derniere } });
      }
    } catch (e) {
      erreurs.push(`${r.id} : ${e instanceof Error ? e.message : "erreur"}`);
    }
  }
  return { abonnements: dues.length, factures, erreurs };
}
