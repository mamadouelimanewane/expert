import { z } from "zod";

/** Forfait d'honoraires = abonnement de facturation récurrente existant (facturé en brouillon par le passage quotidien). */
export const schemaForfait = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/i), libelle: z.string().trim().min(2).max(200), montantHT: z.number().positive().max(1e11),
  tauxTVA: z.number().min(0).max(30), frequence: z.enum(["MENSUEL", "TRIMESTRIEL", "ANNUEL"]),
  prochaineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), revalorisationPct: z.number().min(0).max(50).nullable().optional(), actif: z.boolean().optional(),
});

export const schemaModele = z.object({
  titre: z.string().trim().min(2).max(160), categorie: z.string().trim().min(1).max(40), corps: z.string().trim().min(10).max(20000), actif: z.boolean().optional(),
});
