// ─────────────────────────────────────────────────────────────────────────────
// Liste de demandes vivante (« PBC list ») : modèles par mission, contrôle
// automatique des réponses du client et calendrier des relances.
// Partie pure, sans base de données.
// ─────────────────────────────────────────────────────────────────────────────

export type ModeleDemande = { titre: string; categorie: string; details: string; attendu: "document" | "texte"; formats?: ("pdf" | "image" | "tableur")[]; mots?: string[] };
export type Lot = { id: string; libelle: string; description: string; demandes: ModeleDemande[] };

export const LOTS: Lot[] = [
  {
    id: "audit", libelle: "Audit légal (CAC)", description: "Liste de demandes d'ouverture d'un commissariat aux comptes.",
    demandes: [
      { titre: "Balance générale au 31/12", categorie: "Comptabilité", details: "Balance générale définitive de l'exercice (format tableur).", attendu: "document", formats: ["tableur", "pdf"], mots: ["balance"] },
      { titre: "Grand livre de l'exercice", categorie: "Comptabilité", details: "Grand livre général ou export FEC.", attendu: "document", formats: ["tableur", "pdf"], mots: ["grand", "livre", "fec"] },
      { titre: "Relevés bancaires de décembre", categorie: "Trésorerie", details: "Relevés de tous les comptes bancaires pour décembre et janvier suivant.", attendu: "document", formats: ["pdf"], mots: ["releve", "banque", "bank"] },
      { titre: "Rapprochements bancaires au 31/12", categorie: "Trésorerie", details: "État de rapprochement signé pour chaque compte.", attendu: "document", formats: ["pdf", "tableur"], mots: ["rapprochement"] },
      { titre: "Procès-verbaux d'AG et de conseil", categorie: "Juridique", details: "PV de l'exercice et de la dernière AG d'approbation.", attendu: "document", formats: ["pdf"], mots: ["pv", "proces", "assemblee", "conseil"] },
      { titre: "Contrats significatifs", categorie: "Juridique", details: "Contrats conclus ou modifiés pendant l'exercice (baux, emprunts, clients clés).", attendu: "document", formats: ["pdf"] },
      { titre: "Inventaire physique des stocks", categorie: "Stocks", details: "État d'inventaire valorisé et feuilles de comptage.", attendu: "document", formats: ["tableur", "pdf"], mots: ["inventaire", "stock"] },
      { titre: "Tableau des immobilisations", categorie: "Immobilisations", details: "Acquisitions, cessions et plan d'amortissement.", attendu: "document", formats: ["tableur", "pdf"], mots: ["immobilisation", "amortissement"] },
      { titre: "Balance âgée clients", categorie: "Ventes", details: "Créances clients par ancienneté au 31/12.", attendu: "document", formats: ["tableur", "pdf"], mots: ["client", "agee", "creance"] },
      { titre: "Balance âgée fournisseurs", categorie: "Achats", details: "Dettes fournisseurs par ancienneté au 31/12.", attendu: "document", formats: ["tableur", "pdf"], mots: ["fournisseur", "agee", "dette"] },
      { titre: "Livre de paie et déclarations sociales", categorie: "Personnel", details: "Livre de paie annuel, déclarations CSS et IPRES.", attendu: "document", formats: ["tableur", "pdf"], mots: ["paie", "css", "ipres", "salaire"] },
      { titre: "Lettre d'affirmation", categorie: "Direction", details: "Lettre d'affirmation signée par la direction.", attendu: "document", formats: ["pdf"], mots: ["affirmation"] },
      { titre: "Litiges et engagements hors bilan", categorie: "Direction", details: "Liste des litiges en cours, cautions et garanties données.", attendu: "texte" },
    ],
  },
  {
    id: "cloture", libelle: "Clôture annuelle", description: "Pièces attendues pour arrêter les comptes de l'exercice.",
    demandes: [
      { titre: "Relevés bancaires au 31/12", categorie: "Trésorerie", details: "Relevés de tous les comptes au 31/12.", attendu: "document", formats: ["pdf"], mots: ["releve", "banque"] },
      { titre: "État des stocks au 31/12", categorie: "Stocks", details: "Inventaire valorisé.", attendu: "document", formats: ["tableur", "pdf"], mots: ["stock", "inventaire"] },
      { titre: "Factures non parvenues", categorie: "Achats", details: "Prestations reçues en décembre dont la facture arrivera en janvier.", attendu: "texte" },
      { titre: "Factures à établir", categorie: "Ventes", details: "Livraisons ou prestations de décembre non encore facturées.", attendu: "texte" },
      { titre: "Emprunts : tableaux d'amortissement", categorie: "Financement", details: "Tableau à jour pour chaque emprunt.", attendu: "document", formats: ["pdf", "tableur"], mots: ["emprunt", "amortissement", "echeancier"] },
      { titre: "Caisse : procès-verbal de comptage", categorie: "Trésorerie", details: "Comptage de caisse au 31/12 signé.", attendu: "document", formats: ["pdf", "image"], mots: ["caisse"] },
    ],
  },
  {
    id: "fiscal", libelle: "Déclarations fiscales annuelles", description: "Éléments pour la liasse et l'impôt sur les sociétés.",
    demandes: [
      { titre: "Avis d'imposition et quittances", categorie: "Fiscalité", details: "Quittances des acomptes d'IS et de la patente/CFPB.", attendu: "document", formats: ["pdf", "image"], mots: ["quittance", "avis", "acompte"] },
      { titre: "Dons et libéralités", categorie: "Fiscalité", details: "Justificatifs des dons versés.", attendu: "document", formats: ["pdf", "image"] },
      { titre: "Véhicules de tourisme", categorie: "Fiscalité", details: "Liste des véhicules et cartes grises (réintégrations).", attendu: "document", formats: ["pdf", "image"] },
      { titre: "Rémunérations des dirigeants", categorie: "Fiscalité", details: "Montants versés aux dirigeants et associés.", attendu: "texte" },
    ],
  },
];

const FORMATS: Record<string, RegExp> = {
  pdf: /^application\/pdf$/,
  image: /^image\//,
  tableur: /(spreadsheet|excel|csv|vnd\.ms-excel|text\/csv|opendocument\.spreadsheet)/,
};

export type Controle = { conforme: boolean; alertes: string[]; at: string };

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Contrôle automatique d'une réponse : présence de ce qui est attendu,
 * format du fichier, cohérence du nom de fichier avec la demande.
 * Une réponse non conforme passe « À revoir » ; elle n'est jamais rejetée sans un humain.
 */
export function controlerReponse(d: { attendu: "document" | "texte"; formats?: string[]; mots?: string[] }, r: { texte?: string | null; fichiers: { nom: string; mimeType: string; taille: number }[] }, quand = new Date()): Controle {
  const alertes: string[] = [];
  if (d.attendu === "document" && r.fichiers.length === 0) alertes.push("Un document est attendu, aucune pièce n'a été jointe.");
  if (d.attendu === "texte" && !r.texte?.trim() && r.fichiers.length === 0) alertes.push("Une réponse écrite est attendue.");
  for (const f of r.fichiers) {
    if (f.taille < 1024) alertes.push(`« ${f.nom} » semble vide.`);
    if (d.formats?.length && !d.formats.some((x) => FORMATS[x]?.test(f.mimeType))) alertes.push(`« ${f.nom} » n'est pas au format attendu (${d.formats.join(" ou ")}).`);
  }
  if (d.mots?.length && r.fichiers.length && !r.fichiers.some((f) => d.mots!.some((m) => sansAccents(f.nom).includes(m)))) {
    alertes.push("Le nom du fichier ne correspond pas à la demande : vérifiez qu'il s'agit du bon document.");
  }
  return { conforme: alertes.length === 0, alertes, at: quand.toISOString() };
}

/** Faut-il relancer ? 2 jours avant l'échéance, le jour même, puis tous les 3 jours, 5 relances au plus. */
export function relanceDue(d: { statut: string; echeance: Date | null; relances: number; derniereRelanceAt: Date | null }, maintenant = new Date()): boolean {
  if (!["ENVOYEE", "A_REVOIR"].includes(d.statut) || !d.echeance || d.relances >= 5) return false;
  const jours = (d.echeance.getTime() - maintenant.getTime()) / 86_400_000;
  const depuis = d.derniereRelanceAt ? (maintenant.getTime() - d.derniereRelanceAt.getTime()) / 86_400_000 : Infinity;
  if (depuis < 1) return false;
  if (jours > 2) return false;
  if (jours > 0) return d.relances === 0;
  // Jour de l'échéance : une relance, sauf si on vient d'en faire une. Ensuite : tous les 3 jours.
  const jourMeme = jours > -1 && d.relances <= 1;
  return jourMeme || depuis >= 3;
}

export function messageRelance(nomClient: string, demandes: { titre: string; echeance: Date | null }[]) {
  const lignes = demandes.map((d) => `• ${d.titre}${d.echeance ? ` (pour le ${d.echeance.toLocaleDateString("fr-FR", { timeZone: "UTC" })})` : ""}`);
  return `Bonjour ${nomClient}, nous attendons encore de votre part :\n${lignes.join("\n")}\nVous pouvez répondre directement depuis votre espace, onglet « Demandes ». Merci !`;
}
