import { z } from "zod";

export const SPECIALITES_ANNUAIRE = ["Tenue comptable", "Fiscalité", "Paie et social", "Commissariat aux comptes", "Audit contractuel", "Conseil et financement", "Juridique et secrétariat", "Évaluation, fusions", "Secteur public", "Microfinance", "Assurance", "Mines et énergie", "ONG et projets", "Informatique et systèmes"] as const;

export const profilSchema = z.object({
  publie: z.boolean(),
  nomAffiche: z.string().trim().min(2).max(120),
  presentation: z.string().trim().max(1500).default(""),
  specialites: z.array(z.enum(SPECIALITES_ANNUAIRE)).max(8).default([]),
  pays: z.array(z.string().regex(/^[A-Z]{2}$/)).max(17).default([]),
  villes: z.string().trim().max(200).default(""),
  recherche: z.string().trim().max(500).default(""),
  contactEmail: z.string().trim().email().max(200),
});
