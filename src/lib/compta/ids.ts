import { z } from "zod";

/** Identifiant MongoDB (24 caractères hexadécimaux) : refusé en 400 plutôt qu'en erreur 500 de la base. */
export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const zId = z.string().regex(OBJECT_ID, "Identifiant invalide.");
