// Exécution d'un régime de rémunération sur une période (indicateurs réels + saisies), ajustements manuels compris.
import { z } from "zod";
import { calculerPrimes, calculerRepartition, definitionSchema, type ResultatBeneficiaire } from "./remuneration";
import { beneficiairesDuPlan, chargerParametres, indicateursPeriode } from "./serveur";

export const saisiesSchema = z.object({
  resultatDistribuable: z.number().min(0).max(1e13).optional(),
  enveloppeSaisie: z.number().min(0).max(1e13).optional(),
  indicateursManuels: z.record(z.string(), z.record(z.string(), z.number().finite())).default({}),
  ajustements: z.record(z.string(), z.object({ montant: z.number().finite().min(-1e12).max(1e12), motif: z.string().trim().min(1).max(200) })).default({}),
});
export type Saisies = z.infer<typeof saisiesSchema>;

export type ResultatAjuste = ResultatBeneficiaire & { ajustement?: { montant: number; motif: string }; final: number };

export async function executerCalcul(cabinetId: string | null, plan: { type: string; definition: unknown }, debut: Date, fin: Date, saisies: Saisies) {
  const p = await chargerParametres(cabinetId);
  const def = definitionSchema.parse(plan.definition ?? {});
  const ids = await beneficiairesDuPlan(cabinetId, p, def, plan.type);
  const { beneficiaires, cabinet } = await indicateursPeriode(cabinetId, p, def, ids, debut, fin, saisies.indicateursManuels);
  const objectifs = Object.fromEntries(ids.map((u) => [u, (p.objectifsHeures[u] ?? 0) * Math.min(1, (fin.getTime() - debut.getTime()) / (365.25 * 86400000))]));
  const e = def.enveloppe;
  const enveloppe = e.mode === "FIXE" ? e.montant : e.mode === "POURCENT_CABINET" ? Math.round(((e.base === "HONORAIRES_ENCAISSES" ? cabinet.encaisse : cabinet.facture) * e.taux) / 100) : e.mode === "SAISIE" ? saisies.enveloppeSaisie ?? null : null;
  const avertissements: string[] = [];
  if (!ids.length) avertissements.push(plan.type === "REPARTITION_ASSOCIES" ? "Aucun associé déclaré dans les paramètres RH." : "Aucun bénéficiaire pour ce régime.");
  if (e.mode === "SAISIE" && saisies.enveloppeSaisie == null) avertissements.push("Enveloppe à saisir pour ce calcul.");
  if (plan.type === "REPARTITION_ASSOCIES" && saisies.resultatDistribuable == null) avertissements.push("Résultat distribuable à saisir (montant arrêté par les associés).");
  const r = plan.type === "REPARTITION_ASSOCIES"
    ? calculerRepartition(def, beneficiaires, { enveloppe, objectifs, resultatDistribuable: saisies.resultatDistribuable ?? 0 })
    : calculerPrimes(def, beneficiaires, { enveloppe, objectifs });
  const resultats: ResultatAjuste[] = r.resultats.map((x) => {
    const a = saisies.ajustements[x.userId];
    const final = Math.round(x.total + (a?.montant ?? 0));
    return { ...x, ajustement: a, final, ...(x.solde != null ? { solde: final - (x.prelevements ?? 0) } : {}) };
  });
  const sansPortefeuille = def.regles.some((g) => g.indicateur.startsWith("HONORAIRES") || g.indicateur.includes("CLIENTS")) && ids.some((u) => !(p.portefeuilles[u]?.length));
  if (sansPortefeuille) avertissements.push("Certains bénéficiaires n'ont pas de portefeuille de clients paramétré : leurs indicateurs d'honoraires valent 0.");
  return { resultats, total: resultats.reduce((s, x) => s + x.final, 0), enveloppe: r.enveloppe, cabinet, avertissements: [...avertissements, ...r.avertissements], periodicite: def.periodicite };
}
