// Indépendance à l'échelle du cabinet : déclarations annuelles, services non-audit rendus aux clients audités,
// dépendance aux honoraires et ancienneté de l'associé signataire. Les seuils indiqués sont des repères du Code
// IESBA pour les entités d'intérêt public ; le code applicable dans chaque pays fait foi.

export const QUESTIONS_INDEPENDANCE = [
  { cle: "INTERETS", libelle: "Détenez-vous (vous ou un proche) des intérêts financiers dans un client audité par le cabinet ?" },
  { cle: "FAMILLE", libelle: "Un proche occupe-t-il un poste de direction ou un poste comptable chez un client audité ?" },
  { cle: "EMPLOI", libelle: "Avez-vous été salarié ou dirigeant d'un client audité au cours des deux dernières années ?" },
  { cle: "PRET", libelle: "Avez-vous un prêt, une caution ou une relation d'affaires avec un client audité (hors conditions normales) ?" },
  { cle: "CADEAUX", libelle: "Avez-vous reçu des cadeaux ou avantages d'un client audité au-delà d'une valeur manifestement insignifiante ?" },
  { cle: "SERVICES", libelle: "Avez-vous préparé des écritures, des états financiers ou des décisions de gestion pour un client que vous auditez ?" },
] as const;

export type ReponsesIndependance = Record<string, { reponse: "OUI" | "NON"; precision?: string }>;

export function declarationComplete(r: ReponsesIndependance) {
  return QUESTIONS_INDEPENDANCE.every((q) => r[q.cle]?.reponse) && QUESTIONS_INDEPENDANCE.every((q) => r[q.cle]?.reponse !== "OUI" || (r[q.cle]?.precision ?? "").trim().length > 0);
}

export const liensDeclares = (r: ReponsesIndependance) => QUESTIONS_INDEPENDANCE.filter((q) => r[q.cle]?.reponse === "OUI").map((q) => q.libelle);

export const SERVICES_NON_AUDIT: Record<string, string> = {
  TENUE_COMPTABLE: "Tenue comptable",
  CONSEIL: "Conseil",
  DECLARATION_FISCALE: "Déclarations fiscales",
  PAIE: "Paie",
};

export type MandatPourIndependance = { id: string; clientId: string; client: string; premierExercice: number; associeSignataire: string | null; honorairesAnnuels: number | null; statut: string };
export type MissionPourIndependance = { clientId: string; type: string; status: string };

export type Menace = { type: "SERVICES" | "HONORAIRES" | "ANCIENNETE"; clientId: string; client: string; gravite: "ATTENTION" | "BLOQUANT"; texte: string };

/** Menaces détectées sur le portefeuille de mandats. */
export function menacesIndependance(o: { mandats: MandatPourIndependance[]; missions: MissionPourIndependance[]; honorairesParClient: Record<string, number>; honorairesTotal: number; exerciceCourant: number; seuilAnciennete?: number; seuilDependancePct?: number }): Menace[] {
  const res: Menace[] = [];
  const seuilAnc = o.seuilAnciennete ?? 7;
  const seuilDep = o.seuilDependancePct ?? 15;
  for (const m of o.mandats.filter((x) => x.statut === "ACTIF")) {
    const services = [...new Set(o.missions.filter((x) => x.clientId === m.clientId && x.status !== "CANCELLED" && SERVICES_NON_AUDIT[x.type]).map((x) => SERVICES_NON_AUDIT[x.type]))];
    if (services.length) {
      const tenue = services.includes("Tenue comptable");
      res.push({ type: "SERVICES", clientId: m.clientId, client: m.client, gravite: tenue ? "BLOQUANT" : "ATTENTION", texte: `Le cabinet rend aussi à ce client : ${services.join(", ")}. ${tenue ? "Tenir la comptabilité d'une entité qu'on certifie crée une menace d'autocontrôle : le cumul est en principe interdit." : "Analyser la menace et les mesures de sauvegarde, et vérifier les interdictions du code applicable."}` });
    }
    const h = o.honorairesParClient[m.clientId] ?? 0;
    if (o.honorairesTotal > 0 && h / o.honorairesTotal * 100 > seuilDep) res.push({ type: "HONORAIRES", clientId: m.clientId, client: m.client, gravite: "ATTENTION", texte: `Ce client représente ${Math.round(h / o.honorairesTotal * 100)} % des honoraires du cabinet (repère IESBA pour les entités d'intérêt public : ${seuilDep} % deux années de suite).` });
    const anciennete = o.exerciceCourant - m.premierExercice + 1;
    if (m.associeSignataire && anciennete >= seuilAnc) res.push({ type: "ANCIENNETE", clientId: m.clientId, client: m.client, gravite: "ATTENTION", texte: `${m.associeSignataire} signe ce mandat depuis ${anciennete} exercices au moins (repère IESBA de rotation pour les entités d'intérêt public : ${seuilAnc} ans). Vérifier la règle du pays et organiser la rotation si elle s'applique.` });
  }
  return res;
}
