// Validation des hypothèses et des sections rédigées d'un projet (Études & Business plans).
import { z } from "zod";
import { hypothesesVierges, type Hypotheses } from "./business-plan";

const n = (min = 0, max = 1e13) => z.number().finite().min(min).max(max);
const pct = n(-100, 1000);
const annee = z.number().int().min(0).max(10);
const lib = z.string().trim().max(160);
const note = z.string().max(600).optional();

export const hypothesesSchema: z.ZodType<Hypotheses> = z.object({
  general: z.object({ anneeDebut: z.number().int().min(2000).max(2100), duree: z.number().int().min(1).max(10), pays: z.string().trim().min(2).max(3), tauxIS: n(0, 100), impotMinimumPctCA: n(0, 100), tauxActualisation: n(0, 100), tauxChargesPatronales: n(0, 100), chargesSelonPaie: z.boolean() }),
  revenus: z.array(z.object({ libelle: lib, mode: z.enum(["UNITES", "CLIENTS", "ABONNEMENT", "COMMISSION", "FORFAIT"]), quantite: n(), frequence: n(), prix: n(), taux: n(0, 100), croissanceVolume: z.array(pct).max(10), croissancePrix: pct, coutVariablePct: n(0, 1000), note })).max(30),
  chargesFixes: z.array(z.object({ libelle: lib, nature: z.enum(["EXTERNES", "IMPOTS_TAXES"]), montant: n(), croissance: pct, note })).max(60),
  personnel: z.array(z.object({ intitule: lib, effectifs: z.array(n(0, 100000)).max(10), salaireBrutMensuel: n(), moisPayes: n(0, 16), croissance: pct, cadre: z.boolean(), note })).max(60),
  investissements: z.array(z.object({ libelle: lib, montant: n(), annee, dureeAmortissement: z.number().int().min(0).max(100), note })).max(60),
  bfr: z.object({ delaiClientsJours: n(0, 720), delaiFournisseursJours: n(0, 720), stockJoursAchats: n(0, 720) }),
  financement: z.object({
    apports: z.array(z.object({ libelle: lib, montant: n(), annee })).max(20),
    emprunts: z.array(z.object({ libelle: lib, montant: n(), annee, tauxAnnuel: n(0, 100), dureeAnnees: z.number().int().min(1).max(30), differeAnnees: z.number().int().min(0).max(10) })).max(20),
    subventions: z.array(z.object({ libelle: lib, montant: n(), annee, dureeReprise: z.number().int().min(1).max(50) })).max(20),
  }),
  imprevusPct: n(0, 100),
  scenarios: z.object({ pessimiste: z.object({ volume: pct, prix: pct, charges: pct }), optimiste: z.object({ volume: pct, prix: pct, charges: pct }) }),
});

/** Sections du business plan rédigé, dans l'ordre du document. */
export const SECTIONS_BP: { cle: string; titre: string; aide: string }[] = [
  { cle: "resume", titre: "Résumé", aide: "Le projet en une page : besoin, offre, marché, équipe, chiffres clés et financement recherché." },
  { cle: "porteur", titre: "Porteur du projet et équipe", aide: "Parcours, compétences, rôle de chacun, ce qui rend l'équipe crédible." },
  { cle: "offre", titre: "Produits et services", aide: "Ce qui est vendu, à qui, à quel prix, ce qui le distingue." },
  { cle: "marche", titre: "Étude de marché", aide: "Taille du marché, clientèle cible, tendances, sources des chiffres." },
  { cle: "concurrence", titre: "Concurrence", aide: "Concurrents directs et indirects, leurs forces et faiblesses, positionnement." },
  { cle: "strategie", titre: "Stratégie commerciale et marketing", aide: "Canaux de vente, communication, politique de prix, objectifs commerciaux." },
  { cle: "organisation", titre: "Organisation et moyens", aide: "Locaux, équipements, fournisseurs, recrutements, organigramme." },
  { cle: "juridique", titre: "Cadre juridique et fiscal", aide: "Forme juridique, régime fiscal, autorisations et agréments nécessaires." },
  { cle: "financier", titre: "Commentaire du plan financier", aide: "Hypothèses clés, rentabilité, besoin de financement, capacité de remboursement." },
  { cle: "risques", titre: "Risques et mesures", aide: "Principaux risques (marché, exécution, financement) et réponses prévues." },
];
export const redactionSchema = z.record(z.string().max(40), z.string().max(20000));
export const STATUTS_PROJET = ["IDEE", "ETUDE", "BUSINESS_PLAN", "FINANCEMENT", "SUIVI", "ARCHIVE"] as const;
export const LIBELLES_STATUT: Record<(typeof STATUTS_PROJET)[number], string> = { IDEE: "Idée", ETUDE: "Étude de marché", BUSINESS_PLAN: "Business plan", FINANCEMENT: "Dossier de financement", SUIVI: "Suivi", ARCHIVE: "Archivé" };

/** Hypothèses enregistrées, ou hypothèses vierges si elles sont absentes ou invalides. */
export function lireHypotheses(brut: unknown, pays: string): Hypotheses {
  const p = hypothesesSchema.safeParse(brut);
  return p.success ? p.data : hypothesesVierges(new Date().getUTCFullYear() + 1, pays);
}
