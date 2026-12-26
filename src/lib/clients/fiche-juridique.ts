// Fiche juridique et fiscale d'un dossier : les renseignements que demandent les déclarations fiscales d'existence (DFE),
// de modification et de cessation ou cession (DFC) et qui ne figurent pas dans la fiche client (Client.ficheJuridique).
import { z } from "zod";

const t = (max = 200) => z.string().trim().max(max).optional().default("");
const montant = z.number().finite().min(0).nullable().optional().default(null);
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default("");

export const MOTIFS_CESSATION = ["Dissolution", "Liquidation judiciaire", "Faillite", "Fusion-absorption", "Dissolution-confusion", "Cession/vente", "Autres motifs"] as const;
export const NATURES_ETABLISSEMENT = ["Entrepôt", "Magasin", "Succursale (agence)", "Usine", "Boutique", "Autres"] as const;
export const REGIMES_PARTICULIERS = ["Code des Investissements", "Code minier", "Code pétrolier", "Régime franc", "Autres"] as const;
export const OBLIGATIONS_CI = ["Patente", "Impôt BIC/BA", "Impôt BNC", "TVA", "TOB", "Taxe sur les ventes de bois en grumes", "ITS", "AIRSI", "TSE", "Impôts fonciers"] as const;
/** Obligations proposées hors Côte d'Ivoire, en attendant l'imprimé officiel du pays. */
export const OBLIGATIONS_GENERIQUES = ["Impôt sur les sociétés", "Impôt sur le revenu (BIC/BNC)", "TVA", "Patente ou contribution des patentes", "Retenues sur salaires", "Retenues à la source", "Impôts fonciers"] as const;
export const IMPOTS_CESSATION_CI = ["BIC", "BNC", "PATENTE", "TVA", "ITS", "TSE", "IRVM", "IRC", "DROITS D'ENREGISTREMENT", "AUTRES"] as const;

export const ficheJuridiqueSchema = z.object({
  sigle: t(60),
  telephones: t(120), fax: t(40), adressePostale: t(200),
  rccmDelivreLe: jour, rccmDelivrePar: t(120),
  codeCdi: t(40), codeActivite: t(40), regimeImposition: z.enum(["", "RNI", "RSI", "IM", "TEE"]).optional().default(""), employeur: z.boolean().optional().default(false),
  obligations: z.array(z.string().max(80)).max(20).optional().default([]), autresObligations: t(200),
  localisation: z.object({ ville: t(80), commune: t(80), quartier: t(80), rue: t(80), lot: t(40), ilot: t(40), section: t(40), parcelle: t(40), titreFoncier: t(60) }).prefault({}),
  etablissements: z.array(z.object({ nature: z.string().max(60), nombre: z.number().int().min(0).max(9999), localite: t(120) })).max(20).optional().default([]),
  activitePrincipale: z.object({ nature: t(200), debut: jour }).prefault({}),
  autresActivites: z.object({ nature: t(200), debut: jour }).prefault({}),
  chiffreAffairesPrevisionnel: montant,
  capitalSocial: montant,
  associes: z.array(z.object({ nom: z.string().trim().min(1).max(160), adresse: t(200), nationalite: t(60), montant: z.number().finite().min(0) })).max(50).optional().default([]),
  dirigeant: z.object({ nom: t(160), qualite: t(80), bp: t(60), tel: t(60), email: t(120) }).prefault({}),
  proprietaireLocal: z.object({ nom: t(160), ncc: t(40), adresse: t(200), email: t(120), tel: t(60), fax: t(40) }).prefault({}),
  regimeParticulier: z.object({ nature: t(60), precision: t(200), exoneration: z.enum(["", "TOTALE", "PARTIELLE"]).optional().default(""), debut: jour, fin: jour, montant }).prefault({}),
  cessation: z.object({ date: jour, motif: t(60), precision: t(300), impotsDus: z.array(z.string().max(40)).max(12).optional().default([]), autresImpots: t(300), suspensionLe: jour }).prefault({}),
  cession: z.object({ date: jour, beneficeDeclare: montant, montant, cessionnaire: t(160), ncc: t(40), adresse: t(200), bp: t(60), tel: t(60) }).prefault({}),
});
export type FicheJuridique = z.infer<typeof ficheJuridiqueSchema>;

/** Fiche lue en base, complétée des valeurs par défaut (une fiche jamais saisie donne une fiche vide valide). */
export function lireFiche(brut: unknown): FicheJuridique {
  const r = ficheJuridiqueSchema.safeParse(brut ?? {});
  return r.success ? r.data : ficheJuridiqueSchema.parse({});
}

/** Répartition du capital : pourcentage de chaque associé, total, écart avec le capital social déclaré. */
export function repartitionCapital(f: FicheJuridique) {
  const total = f.associes.reduce((s, a) => s + a.montant, 0);
  const base = f.capitalSocial || total;
  const lignes = f.associes.map((a) => ({ ...a, pourcentage: base ? Math.round((a.montant / base) * 10000) / 100 : 0 }));
  return { lignes, total, ecart: f.capitalSocial != null ? Math.round(f.capitalSocial - total) : 0 };
}
