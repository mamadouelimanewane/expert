import { z } from "zod";
import { STATUTS_DEMANDE } from "@/lib/financement/guichets";

export const schemaDemande = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/i),
  dossierCreditId: z.string().regex(/^[0-9a-f]{24}$/i).nullable().optional(),
  guichet: z.string().max(80).nullable().optional(),
  nature: z.enum(["BANQUE", "GARANTIE", "LIGNE", "FONDS_PROPRES", "SUBVENTION", "AFFACTURAGE", "CREDIT_BAIL", "AUTRE"]).optional(),
  organisme: z.string().trim().min(1).max(160).optional(),
  objet: z.string().trim().max(300).optional(),
  montant: z.number().finite().min(0).max(1e13).optional(),
  statut: z.enum(STATUTS_DEMANDE).optional(),
  deposeeLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  decisionLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  montantAccorde: z.number().finite().min(0).max(1e13).nullable().optional(),
  prochaineRelance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  contact: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

export const enDate = (s: string | null | undefined) => (s === undefined ? undefined : s === null ? null : new Date(`${s}T00:00:00Z`));

