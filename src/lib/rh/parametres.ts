// Paramètres de gestion du personnel du cabinet : tout est réglable par le cabinet (aucune règle figée dans le code).
import { z } from "zod";

const id = z.string().regex(/^[0-9a-f]{24}$/);
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const typeAbsenceSchema = z.object({
  code: z.string().trim().min(1).max(30), libelle: z.string().trim().min(1).max(80),
  /** Décompté du solde de congés payés. */
  decompteConges: z.boolean(), paye: z.boolean(), justificatif: z.boolean().default(false),
});
export type TypeAbsence = z.infer<typeof typeAbsenceSchema>;

export const parametresRHSchema = z.object({
  /** Dossier client qui représente le cabinet lui-même (paie, comptabilité). */
  dossierInterneId: id.nullable().default(null),
  /** Associés : accès aux salaires, aux rémunérations et à la validation ; cibles des répartitions de résultat. */
  associes: z.array(id).max(50).default([]),
  /** Validation des congés : par un associé, par l'administrateur, ou par le responsable désigné. */
  validationConges: z.enum(["ASSOCIE", "ADMIN", "RESPONSABLE"]).default("ASSOCIE"),
  responsables: z.record(id, id).default({}),
  // Temps et coûts
  heuresAnnuellesDisponibles: z.number().min(100).max(4000).default(1600),
  categoriesFacturables: z.array(z.string()).default(["PRODUCTION", "CONSEIL", "AUDIT"]),
  objectifsHeures: z.record(id, z.number().min(0).max(4000)).default({}),
  tauxVente: z.record(id, z.number().min(0).max(1e7)).default({}),
  // Congés
  /** Jours ouvrables acquis par mois de service (Sénégal : 2 ; Côte d'Ivoire : à vérifier dans le Code du travail et la convention). */
  joursCongesParMois: z.number().min(0).max(5).nullable().default(null),
  /** Jours ouvrables : du lundi au samedi par défaut (le dimanche est exclu). */
  joursOuvrables: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5, 6]),
  joursFeries: z.array(jour).max(200).default([]),
  debutCompteurConges: jour.nullable().default(null),
  typesAbsence: z.array(typeAbsenceSchema).max(30).default([
    { code: "CP", libelle: "Congé payé", decompteConges: true, paye: true, justificatif: false },
    { code: "MALADIE", libelle: "Maladie", decompteConges: false, paye: true, justificatif: true },
    { code: "EVENEMENT", libelle: "Événement familial", decompteConges: false, paye: true, justificatif: true },
    { code: "EXAMEN", libelle: "Examen / formation", decompteConges: false, paye: true, justificatif: true },
    { code: "SANS_SOLDE", libelle: "Congé sans solde", decompteConges: false, paye: false, justificatif: false },
  ]),
  periodesBloquees: z.array(z.object({ debut: jour, fin: jour, motif: z.string().max(120) })).max(30).default([]),
  // Portefeuilles et associés
  /** Clients rattachés à chaque collaborateur ou associé (responsable ou apporteur), pour les indicateurs de rémunération. */
  portefeuilles: z.record(id, z.array(id).max(5000)).default({}),
  /** Parts de chaque associé dans la répartition (en %, ou nombre de parts). */
  partsAssocies: z.record(id, z.number().min(0).max(1e9)).default({}),
  /** Prélèvements mensuels habituels de chaque associé (avances sur répartition). */
  prelevementsMensuels: z.record(id, z.number().min(0).max(1e12)).default({}),
  // Dossier du collaborateur : documents, compétences, formation, évaluations, parcours d'arrivée et de départ
  categoriesDocuments: z.array(z.string().trim().min(1).max(60)).max(30).default(["Contrat de travail", "Avenant", "Fiche de poste", "Pièce d'identité", "Diplôme", "Attestation de formation", "Certificat médical", "Courrier", "Autre"]),
  alerteExpirationJours: z.number().int().min(0).max(365).default(30),
  referentielCompetences: z.array(z.object({ code: z.string().trim().min(1).max(30), libelle: z.string().trim().min(1).max(100), domaine: z.string().trim().max(60).default("") })).max(80).default([
    { code: "TENUE", libelle: "Tenue comptable SYSCOHADA", domaine: "Comptabilité" },
    { code: "REVISION", libelle: "Révision et clôture des comptes", domaine: "Comptabilité" },
    { code: "ETATS", libelle: "États financiers et liasse fiscale", domaine: "Comptabilité" },
    { code: "FISCAL", libelle: "Fiscalité des entreprises", domaine: "Fiscalité" },
    { code: "PAIE", libelle: "Paie et déclarations sociales", domaine: "Social" },
    { code: "AUDIT", libelle: "Audit et commissariat aux comptes", domaine: "Audit" },
    { code: "JURIDIQUE", libelle: "Droit des sociétés OHADA", domaine: "Juridique" },
    { code: "CONSEIL", libelle: "Conseil de gestion et financement", domaine: "Conseil" },
    { code: "OUTILS", libelle: "Tableur et logiciels du cabinet", domaine: "Outils" },
    { code: "CLIENT", libelle: "Relation client et communication", domaine: "Savoir-être" },
  ]),
  echelleCompetences: z.array(z.string().trim().min(1).max(40)).min(2).max(6).default(["Non acquis", "Notions", "Autonome", "Confirmé", "Référent"]),
  criteresEvaluation: z.array(z.object({ cle: z.string().trim().min(1).max(30), libelle: z.string().trim().min(1).max(100), poids: z.number().min(0).max(100) })).max(20).default([
    { cle: "technique", libelle: "Qualité technique des travaux", poids: 25 },
    { cle: "delais", libelle: "Respect des délais et des échéances", poids: 20 },
    { cle: "productivite", libelle: "Productivité et organisation", poids: 15 },
    { cle: "client", libelle: "Relation avec les clients", poids: 15 },
    { cle: "equipe", libelle: "Travail en équipe", poids: 10 },
    { cle: "autonomie", libelle: "Autonomie et initiative", poids: 15 },
  ]),
  noteMaxEvaluation: z.number().int().min(2).max(20).default(5),
  heuresFormationAnnuelles: z.number().min(0).max(1000).nullable().default(null),
  checklistArrivee: z.array(z.object({ id: z.string().max(30), libelle: z.string().trim().min(1).max(150) })).max(40).default([
    { id: "contrat", libelle: "Contrat signé et classé au dossier" },
    { id: "declaration", libelle: "Déclaration d'embauche aux organismes sociaux" },
    { id: "compte", libelle: "Compte utilisateur et accès créés" },
    { id: "materiel", libelle: "Matériel remis (ordinateur, badge, clés)" },
    { id: "confidentialite", libelle: "Engagement de confidentialité signé" },
    { id: "presentation", libelle: "Présentation de l'équipe, des procédures et des dossiers" },
    { id: "referent", libelle: "Référent ou maître de stage désigné" },
  ]),
  checklistDepart: z.array(z.object({ id: z.string().max(30), libelle: z.string().trim().min(1).max(150) })).max(40).default([
    { id: "transfert", libelle: "Dossiers et travaux en cours transférés" },
    { id: "materiel", libelle: "Matériel restitué" },
    { id: "acces", libelle: "Accès désactivés" },
    { id: "solde", libelle: "Solde de tout compte calculé" },
    { id: "certificat", libelle: "Certificat de travail remis" },
    { id: "declaration", libelle: "Déclaration de sortie aux organismes sociaux" },
  ]),
  // Comptabilité de la paie
  comptesPaie: z.object({ salaires: z.string().default("661"), chargesSociales: z.string().default("664"), netAPayer: z.string().default("422"), organismesSociaux: z.string().default("431"), impots: z.string().default("447"), avances: z.string().default("421"), oppositions: z.string().default("423"), journal: z.string().default("OD") }).default({ salaires: "661", chargesSociales: "664", netAPayer: "422", organismesSociaux: "431", impots: "447", avances: "421", oppositions: "423", journal: "OD" }),
});
export type ParametresRH = z.infer<typeof parametresRHSchema>;

export function lireParametresRH(brut: unknown): ParametresRH {
  const r = parametresRHSchema.safeParse(brut ?? {});
  return r.success ? r.data : parametresRHSchema.parse({});
}

/** Taux de congés proposé selon le pays, avec sa source ; null quand il faut le confirmer. */
export function tauxCongesSuggere(pays: string): { taux: number | null; note: string } {
  if (pays === "SN") return { taux: 2, note: "Sénégal : 2 jours ouvrables par mois de service effectif (Code du travail, loi n° 2026-19)." };
  if (pays === "CI") return { taux: null, note: "Côte d'Ivoire : les sources consultées divergent ; fixer le taux d'après le Code du travail (loi n° 2015-532) et la convention collective applicable." };
  return { taux: null, note: "Taux à fixer selon le droit du travail du pays." };
}
