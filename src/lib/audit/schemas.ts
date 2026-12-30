import { z } from "zod";

// Schémas des documents de travail d'audit (hors fichiers de route, qui n'exportent que des handlers).
const id24 = z.string().regex(/^[0-9a-f]{24}$/i);
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const json = z.array(z.record(z.string(), z.unknown())).max(2000);

export const processusCreation = z.object({ clientId: id24, missionId: id24.nullable().optional(), exercice: z.number().int().min(1990).max(2100), processus: z.string().min(2).max(40), description: z.string().max(10000).optional(), controles: json.optional(), faiblesses: json.optional() });
export const processusMaj = processusCreation.partial();

export const missionAssuranceCreation = z.object({ clientId: id24, type: z.enum(["EXAMEN_LIMITE", "EXAMEN_INTERMEDIAIRE", "PROCEDURES_CONVENUES", "ATTESTATION"]), objet: z.string().trim().min(3).max(500), destinataire: z.string().max(300).optional(), periodeDebut: jour.nullable().optional(), periodeFin: jour.nullable().optional(), procedures: json.optional(), conclusion: z.string().max(10000).optional(), rapport: z.string().max(60000).optional(), statut: z.enum(["PREPARATION", "REVUE", "EMIS"]).optional() });
export const missionAssuranceMaj = missionAssuranceCreation.partial();

export const bailleurCreation = z.object({ clientId: id24, bailleur: z.string().trim().min(2).max(200), intitule: z.string().trim().min(2).max(300), reference: z.string().max(120).nullable().optional(), devise: z.string().regex(/^[A-Z]{3}$/).optional(), debut: jour.nullable().optional(), fin: jour.nullable().optional(), lignes: json.optional(), depenses: z.array(z.record(z.string(), z.unknown())).max(20000).optional(), statut: z.enum(["EN_COURS", "RAPPORT_EMIS"]).optional() });
export const bailleurMaj = bailleurCreation.partial();

export const planInterneCreation = z.object({ clientId: id24, debut: z.number().int().min(2000).max(2100), univers: json.optional() });
export const planInterneMaj = planInterneCreation.partial();
