// ─────────────────────────────────────────────────────────────────────────────
// Portail client par segment : TPE, PME, grande entreprise.
//
// Un commerçant, une PME et une grande entreprise n'attendent pas la même chose
// de leur cabinet. La TPE veut envoyer une photo et savoir ce qu'on lui
// demande ; la PME suit ses chiffres et ses échéances ; la grande entreprise
// suit des missions, une liste de demandes et des livrables. Le segment fixe
// les modules affichés par défaut et le vocabulaire ; le cabinet peut ensuite
// activer ou retirer chaque module client par client.
// ─────────────────────────────────────────────────────────────────────────────

export type SegmentPortail = "TPE" | "PME" | "GRANDE_ENTREPRISE";

export const SEGMENTS: { id: SegmentPortail; libelle: string; description: string }[] = [
  { id: "TPE", libelle: "TPE / commerçant", description: "Envoi de photos de pièces, saisie simple des recettes et dépenses, vocabulaire sans jargon." },
  { id: "PME", libelle: "PME", description: "Indicateurs du mois et de l'année, pièces demandées, échéances, missions et échanges avec le cabinet." },
  { id: "GRANDE_ENTREPRISE", libelle: "Grande entreprise", description: "Suivi des missions et livrables, liste des demandes du cabinet, calendrier fiscal — sans saisie comptable." },
];

export type ModulePortail =
  | "depot_pieces" | "pieces_demandees" | "saisie" | "indicateurs" | "score" | "missions" | "echeances" | "documents" | "messagerie";

export const MODULES: { id: ModulePortail; libelle: string; description: string; parDefaut: SegmentPortail[] }[] = [
  { id: "depot_pieces", libelle: "Dépôt de pièces", description: "Le client envoie la photo ou le PDF d'une facture ou d'un reçu ; la lecture automatique démarre aussitôt.", parDefaut: ["TPE", "PME", "GRANDE_ENTREPRISE"] },
  { id: "pieces_demandees", libelle: "Pièces demandées", description: "La liste des justificatifs que le cabinet attend, à envoyer d'un geste.", parDefaut: ["TPE", "PME", "GRANDE_ENTREPRISE"] },
  { id: "saisie", libelle: "Saisie recettes / dépenses", description: "Cahier de caisse simplifié, sans vocabulaire comptable.", parDefaut: ["TPE"] },
  { id: "indicateurs", libelle: "Indicateurs", description: "Ventes et dépenses du mois et de l'année, tirées des écritures tenues par le cabinet.", parDefaut: ["PME"] },
  { id: "score", libelle: "Score de santé financière", description: "Score et notation calculés par le cabinet.", parDefaut: ["TPE", "PME"] },
  { id: "missions", libelle: "Missions et livrables", description: "Missions en cours et leurs dates limites.", parDefaut: ["PME", "GRANDE_ENTREPRISE"] },
  { id: "echeances", libelle: "Échéances fiscales", description: "Déclarations à venir et leur statut.", parDefaut: ["TPE", "PME", "GRANDE_ENTREPRISE"] },
  { id: "documents", libelle: "Documents", description: "Documents partagés par le cabinet.", parDefaut: ["TPE", "PME", "GRANDE_ENTREPRISE"] },
  { id: "messagerie", libelle: "Messagerie", description: "Échanges écrits avec le cabinet.", parDefaut: ["TPE", "PME", "GRANDE_ENTREPRISE"] },
];

const IDS_MODULES = new Set<string>(MODULES.map((m) => m.id));

export type ConfigPortail = { segment: SegmentPortail; modules: ModulePortail[]; segmentDeduit: boolean; modulesParDefaut: boolean };

/** Segment proposé quand le cabinet n'en a pas choisi : régime fiscal, effectif et groupe. */
export function segmentParDefaut(c: { fiscalRegime?: string | null; nbSalaries?: number; nbEntitesConsolidees?: number }): SegmentPortail {
  if (c.fiscalRegime === "CME" || c.fiscalRegime === "MICRO_ENTREPRISE") return "TPE";
  if ((c.nbSalaries ?? 0) >= 100 || (c.nbEntitesConsolidees ?? 0) > 0) return "GRANDE_ENTREPRISE";
  return "PME";
}

export function modulesParDefaut(segment: SegmentPortail): ModulePortail[] {
  return MODULES.filter((m) => m.parDefaut.includes(segment)).map((m) => m.id);
}

function estSegment(x: unknown): x is SegmentPortail {
  return x === "TPE" || x === "PME" || x === "GRANDE_ENTREPRISE";
}

/** Configuration effective à partir de ce qui est enregistré (JSON libre) et du profil du client. */
export function configEffective(enregistree: unknown, profil: Parameters<typeof segmentParDefaut>[0]): ConfigPortail {
  const brut = (enregistree && typeof enregistree === "object" ? enregistree : {}) as { segment?: unknown; modules?: unknown };
  const segmentDeduit = !estSegment(brut.segment);
  const segment = segmentDeduit ? segmentParDefaut(profil) : (brut.segment as SegmentPortail);
  const listes = Array.isArray(brut.modules) ? brut.modules.filter((m): m is ModulePortail => typeof m === "string" && IDS_MODULES.has(m)) : null;
  return { segment, modules: listes ?? modulesParDefaut(segment), segmentDeduit, modulesParDefaut: listes === null };
}

/** Valide ce que le cabinet envoie ; modules: null revient aux modules par défaut du segment. */
export function validerConfig(x: unknown): { ok: true; valeur: { segment: SegmentPortail; modules: ModulePortail[] | null } } | { ok: false; erreur: string } {
  if (!x || typeof x !== "object") return { ok: false, erreur: "Configuration attendue." };
  const { segment, modules } = x as { segment?: unknown; modules?: unknown };
  if (!estSegment(segment)) return { ok: false, erreur: "Segment inconnu : TPE, PME ou GRANDE_ENTREPRISE." };
  if (modules === null || modules === undefined) return { ok: true, valeur: { segment, modules: null } };
  if (!Array.isArray(modules) || modules.some((m) => typeof m !== "string" || !IDS_MODULES.has(m))) return { ok: false, erreur: "Module inconnu." };
  return { ok: true, valeur: { segment, modules: [...new Set(modules)] as ModulePortail[] } };
}

/** Vocabulaire du portail selon le segment. */
export const LIBELLES: Record<SegmentPortail, { accueil: string; pieces: string; deposer: string; documents: string; missions: string; sousTitre: string }> = {
  TPE: {
    accueil: "Mon espace", pieces: "Ce que le cabinet me demande", deposer: "Envoyer une photo de facture ou de reçu",
    documents: "Mes papiers", missions: "Ce que fait le cabinet pour moi", sousTitre: "Envoyez vos reçus, notez vos ventes et dépenses : votre cabinet s'occupe du reste.",
  },
  PME: {
    accueil: "Tableau de bord", pieces: "Pièces demandées", deposer: "Déposer des pièces",
    documents: "Documents", missions: "Missions en cours", sousTitre: "Vos chiffres, vos échéances et les pièces attendues par votre cabinet.",
  },
  GRANDE_ENTREPRISE: {
    accueil: "Synthèse", pieces: "Liste des demandes du cabinet", deposer: "Transmettre des justificatifs",
    documents: "Livrables et documents", missions: "Missions et livrables", sousTitre: "Avancement des missions, demandes en cours et calendrier fiscal.",
  },
};
