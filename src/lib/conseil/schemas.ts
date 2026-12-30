import { z } from "zod";

const id24 = z.string().regex(/^[0-9a-f]{24}$/i);
const json = z.array(z.record(z.string(), z.unknown())).max(2000);

export const diagnosticCreation = z.object({ clientId: id24, type: z.enum(["GENERAL", "SOCIAL"]), reponses: z.record(z.string(), z.object({ reponse: z.enum(["OUI", "PARTIEL", "NON", "NA"]), commentaire: z.string().max(1000).optional() })).optional(), synthese: z.string().max(10000).nullable().optional() });
export const diagnosticMaj = diagnosticCreation.partial();

export const logicielCreation = z.object({ clientId: id24, titre: z.string().trim().min(2).max(200), exigences: json.optional(), solutions: json.optional(), planning: json.optional() });
export const logicielMaj = logicielCreation.partial();

export const retournementCreation = z.object({ clientId: id24, exercice: z.number().int().min(1990).max(2100), situation: z.record(z.string(), z.unknown()).optional(), creanciers: json.optional() });
export const retournementMaj = retournementCreation.partial();
