import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
/** Saisie d'une formation (une ou plusieurs personnes inscrites). */
export const formationSchema = z.object({
  userIds: z.array(z.string().regex(/^[0-9a-f]{24}$/)).min(1).max(200),
  intitule: z.string().trim().min(1).max(200), organisme: z.string().trim().max(150).nullable().optional(), categorie: z.string().trim().max(80).nullable().optional(),
  debut: date, fin: date, heures: z.number().min(0).max(2000).default(0), cout: z.number().min(0).max(1e10).default(0),
  statut: z.enum(["DEMANDEE", "PLANIFIEE", "REALISEE", "ANNULEE"]).default("PLANIFIEE"),
  competences: z.array(z.string().max(30)).max(20).default([]), notes: z.string().max(2000).nullable().optional(),
});
