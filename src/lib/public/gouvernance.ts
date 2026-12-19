// Secteur public sénégalais — gouvernance des entités du secteur parapublic.
// Cadre : loi d'orientation n° 2022-08 du 19 avril 2022 relative au secteur parapublic
// (remplace la loi n° 90-07 du 26 juin 1990). Les points ci-dessous sont des éléments à
// vérifier ; le texte de création et les statuts de chaque entité font foi.

export const TYPES_ENTITE = {
  ETABLISSEMENT_PUBLIC: { libelle: "Établissement public", regime: "PUBLIC", societe: false },
  AGENCE: { libelle: "Agence ou structure assimilée", regime: "PUBLIC", societe: false },
  SOCIETE_NATIONALE: { libelle: "Société nationale", regime: "SYSCOHADA", societe: true },
  SPPM: { libelle: "Société à participation publique majoritaire", regime: "SYSCOHADA", societe: true },
} as const;
export type TypeEntite = keyof typeof TYPES_ENTITE;
export const estTypeEntite = (t: unknown): t is TypeEntite => typeof t === "string" && t in TYPES_ENTITE;

/** Régime comptable usuel : comptabilité publique (agent comptable) ou SYSCOHADA. À confirmer par le texte de création. */
export const regimeComptable = (t: TypeEntite) => TYPES_ENTITE[t].regime;

export const SOURCE_LOI = "Loi d'orientation n° 2022-08 du 19 avril 2022 relative au secteur parapublic";

export type FicheGouvernance = {
  statutsConformes: boolean; organeDeliberant: boolean; administrateursIndependants: number; representantsSalaries: number;
  comiteAudit: boolean; comiteRemuneration: boolean; commissaireAuxComptes?: string | null;
  controleInterne: boolean; controleGestion: boolean; auditInterne: boolean; contratPerformance: boolean;
};
export type Reunion = { organe: string; date: Date | string; pvSigne: boolean };

type Exigence = { cle: string; libelle: string; pour: "TOUS" | "SOCIETES"; ok: (f: FicheGouvernance) => boolean };
export const EXIGENCES: Exigence[] = [
  { cle: "statuts", libelle: "Statuts mis en conformité avec la loi 2022-08", pour: "TOUS", ok: (f) => f.statutsConformes },
  { cle: "organe", libelle: "Organe délibérant constitué et distinct de l'organe exécutif", pour: "TOUS", ok: (f) => f.organeDeliberant },
  { cle: "independants", libelle: "Administrateurs indépendants au sein de l'organe délibérant", pour: "TOUS", ok: (f) => f.administrateursIndependants > 0 },
  { cle: "salaries", libelle: "Représentation des salariés à l'organe délibérant", pour: "TOUS", ok: (f) => f.representantsSalaries > 0 },
  { cle: "comiteAudit", libelle: "Comité d'audit", pour: "TOUS", ok: (f) => f.comiteAudit },
  { cle: "comiteRemuneration", libelle: "Comité des rémunérations", pour: "TOUS", ok: (f) => f.comiteRemuneration },
  { cle: "cac", libelle: "Commissaire aux comptes désigné", pour: "TOUS", ok: (f) => !!f.commissaireAuxComptes?.trim() },
  { cle: "controleInterne", libelle: "Dispositif de contrôle interne", pour: "TOUS", ok: (f) => f.controleInterne },
  { cle: "controleGestion", libelle: "Contrôle de gestion", pour: "TOUS", ok: (f) => f.controleGestion },
  { cle: "auditInterne", libelle: "Audit interne", pour: "TOUS", ok: (f) => f.auditInterne },
  { cle: "performance", libelle: "Contrat de performance avec l'État, lorsqu'il est prévu", pour: "TOUS", ok: (f) => f.contratPerformance },
];

export const FICHE_VIDE: FicheGouvernance = { statutsConformes: false, organeDeliberant: false, administrateursIndependants: 0, representantsSalaries: 0, comiteAudit: false, comiteRemuneration: false, commissaireAuxComptes: null, controleInterne: false, controleGestion: false, auditInterne: false, contratPerformance: false };

/** Grille de conformité + points d'alerte sur l'activité des organes pour un exercice. */
export function evaluerGouvernance(fiche: FicheGouvernance | null, type: TypeEntite, reunions: Reunion[], exercice: number) {
  const f = fiche ?? FICHE_VIDE;
  const societe = TYPES_ENTITE[type].societe;
  const points = EXIGENCES.filter((e) => e.pour === "TOUS" || societe).map((e) => ({ cle: e.cle, libelle: e.libelle, ok: e.ok(f) }));
  const score = points.length ? Math.round((points.filter((p) => p.ok).length / points.length) * 100) : 0;
  const delAnnee = reunions.filter((r) => new Date(r.date).getFullYear() === exercice);
  const nb = (o: string) => delAnnee.filter((r) => r.organe === o).length;
  const alertes: string[] = [];
  if (f.organeDeliberant && nb("CONSEIL") === 0) alertes.push(`Aucune réunion de l'organe délibérant enregistrée en ${exercice}.`);
  if (f.comiteAudit && nb("COMITE_AUDIT") === 0) alertes.push(`Le comité d'audit ne s'est pas réuni en ${exercice}.`);
  const sansPv = delAnnee.filter((r) => !r.pvSigne).length;
  if (sansPv) alertes.push(`${sansPv} réunion(s) sans procès-verbal signé.`);
  if (!f.commissaireAuxComptes?.trim()) alertes.push("Aucun commissaire aux comptes renseigné.");
  return { points, score, alertes, reunions: { conseil: nb("CONSEIL"), comiteAudit: nb("COMITE_AUDIT"), comiteRemuneration: nb("COMITE_REMUNERATION"), assemblee: nb("ASSEMBLEE") } };
}

// ── Organes de contrôle et suivi des recommandations ─────────────────────────
export const SOURCES_CONTROLE = {
  CAC: "Commissaire aux comptes",
  CONTROLEUR_FINANCIER: "Contrôleur financier",
  CONTROLEUR_ETAT: "Contrôleur d'État",
  AUDIT_INTERNE: "Audit interne",
  CONTROLE_GESTION: "Contrôle de gestion",
  COUR_DES_COMPTES: "Cour des comptes",
  IGE: "Inspection générale d'État",
  AUTRE: "Autre organe",
} as const;
export const STATUTS_RECO = ["OUVERTE", "EN_COURS", "MISE_EN_OEUVRE", "ABANDONNEE"] as const;

export type Recommandation = { source: string; statut: string; echeance?: Date | string | null };
export const enRetard = (r: Recommandation, aujourdHui = new Date()) => (r.statut === "OUVERTE" || r.statut === "EN_COURS") && !!r.echeance && new Date(r.echeance) < aujourdHui;

export function syntheseRecommandations(recos: Recommandation[], aujourdHui = new Date()) {
  const parSource = Object.entries(SOURCES_CONTROLE).map(([cle, libelle]) => {
    const l = recos.filter((r) => r.source === cle);
    return { source: cle, libelle, total: l.length, ouvertes: l.filter((r) => r.statut === "OUVERTE" || r.statut === "EN_COURS").length, enRetard: l.filter((r) => enRetard(r, aujourdHui)).length };
  }).filter((s) => s.total > 0);
  const closes = recos.filter((r) => r.statut !== "ABANDONNEE");
  const misesEnOeuvre = recos.filter((r) => r.statut === "MISE_EN_OEUVRE").length;
  return {
    parSource,
    total: recos.length,
    ouvertes: recos.filter((r) => r.statut === "OUVERTE" || r.statut === "EN_COURS").length,
    enRetard: recos.filter((r) => enRetard(r, aujourdHui)).length,
    tauxMiseEnOeuvre: closes.length ? Math.round((misesEnOeuvre / closes.length) * 100) : 0,
  };
}

// ── Programme de travail du commissaire aux comptes d'une entité publique ─────
// Points spécifiques qui s'ajoutent au programme d'audit habituel (normes ISA / ONECCA).
export const PROGRAMME_CAC_PUBLIC: { section: string; diligences: string[] }[] = [
  { section: "Gouvernance (loi 2022-08)", diligences: [
    "Vérifier la mise en conformité des statuts et la composition de l'organe délibérant (indépendants, salariés).",
    "Prendre connaissance des procès-verbaux de l'organe délibérant et du comité d'audit de l'exercice.",
    "Vérifier l'existence et le fonctionnement du contrôle interne, de l'audit interne et du contrôle de gestion.",
  ] },
  { section: "Relations financières avec l'État", diligences: [
    "Rapprocher les subventions d'exploitation et d'équipement reçues des montants notifiés et des lois de finances.",
    "Confirmer les créances et dettes réciproques avec l'État et les autres entités publiques (dettes croisées).",
    "Vérifier le traitement comptable des transferts et des biens mis à disposition par l'État.",
  ] },
  { section: "Commande publique", diligences: [
    "Sur un échantillon de marchés, vérifier le respect des procédures du Code des marchés publics (seuils, mise en concurrence, approbation).",
    "Rapprocher les engagements contractuels des marchés approuvés et des paiements.",
  ] },
  { section: "Conventions et rémunérations", diligences: [
    "Recenser les conventions avec l'État, la tutelle et les dirigeants ; vérifier leur autorisation.",
    "Contrôler les rémunérations et avantages des dirigeants au regard des décisions de l'organe délibérant.",
  ] },
  { section: "Continuité d'exploitation", diligences: [
    "Apprécier la dépendance aux concours de l'État et les engagements de soutien de l'actionnaire public.",
    "Examiner les capitaux propres au regard des seuils légaux et les mesures de redressement éventuelles.",
  ] },
  { section: "Suivi des contrôles antérieurs", diligences: [
    "Faire le point sur les recommandations du Contrôleur financier, du Contrôleur d'État, de la Cour des comptes et de l'audit interne.",
    "Mentionner dans la lettre de recommandations celles qui restent sans suite.",
  ] },
];
