import { z } from "zod";

export const SOURCES_CONSEIL = ["CONSEIL", "DIAGNOSTIC", "AUDIT_SOCIAL", "AUDIT_INTERNE", "CONTROLE_INTERNE"] as const;
export const LIBELLE_SOURCE: Record<string, string> = { CONSEIL: "Conseil", DIAGNOSTIC: "Diagnostic", AUDIT_SOCIAL: "Audit social", AUDIT_INTERNE: "Audit interne", CONTROLE_INTERNE: "Contrôle interne", CAC: "Commissariat aux comptes" };
export const STATUTS_RECO: Record<string, string> = { OUVERTE: "À faire", EN_COURS: "En cours", MISE_EN_OEUVRE: "Faite", ABANDONNEE: "Abandonnée" };

const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const recoCreation = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/i), source: z.enum(SOURCES_CONSEIL), exercice: z.number().int().min(1990).max(2100).optional(),
  constat: z.string().trim().min(3).max(3000), recommandation: z.string().trim().min(3).max(3000), responsable: z.string().max(200).nullable().optional(),
  echeance: jour.nullable().optional(), priorite: z.enum(["HAUTE", "MOYENNE", "BASSE"]).nullable().optional(), visiblePortail: z.boolean().optional(),
  origineId: z.string().regex(/^[0-9a-f]{24}$/i).nullable().optional(),
});
export const recoMaj = recoCreation.omit({ clientId: true, source: true }).partial().extend({ statut: z.enum(["OUVERTE", "EN_COURS", "MISE_EN_OEUVRE", "ABANDONNEE"]).optional(), suivi: z.string().max(3000).nullable().optional() });
