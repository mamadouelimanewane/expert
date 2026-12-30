// Choix d'un logiciel de gestion : exigences pondérées, notes par solution, coût sur la durée, planning.
// Aucune solution n'est préremplie : le cabinet saisit celles qu'il compare.

export type Exigence = { id: string; categorie: string; libelle: string; poids: number; eliminatoire: boolean };
export type Solution = { id: string; nom: string; notes: Record<string, number>; licenceAnnuelle: number; miseEnPlace: number; commentaire: string };
export type Etape = { id: string; etape: string; debut: string; fin: string; responsable: string };

export const EXIGENCES_TYPES: Omit<Exigence, "id">[] = [
  { categorie: "Comptabilité", libelle: "Plan comptable et états financiers SYSCOHADA révisé", poids: 5, eliminatoire: true },
  { categorie: "Fiscalité", libelle: "Facture normalisée ou électronique conforme au dispositif du pays", poids: 5, eliminatoire: true },
  { categorie: "Fiscalité", libelle: "Déclarations de TVA et retenues préparées par le logiciel", poids: 3, eliminatoire: false },
  { categorie: "Gestion", libelle: "Gestion des stocks et inventaires", poids: 3, eliminatoire: false },
  { categorie: "Gestion", libelle: "Ventes, devis et encaissements (dont mobile money)", poids: 4, eliminatoire: false },
  { categorie: "Paie", libelle: "Paie conforme à la législation du pays", poids: 3, eliminatoire: false },
  { categorie: "Technique", libelle: "Fonctionnement en connexion intermittente et sauvegardes", poids: 4, eliminatoire: false },
  { categorie: "Technique", libelle: "Accès nominatifs, droits par fonction et journal des modifications", poids: 4, eliminatoire: false },
  { categorie: "Service", libelle: "Assistance et formation en français, présence locale", poids: 3, eliminatoire: false },
  { categorie: "Service", libelle: "Export des données (réversibilité)", poids: 3, eliminatoire: false },
];

export function classement(exigences: Exigence[], solutions: Solution[], annees = 3) {
  const poidsTotal = exigences.reduce((s, e) => s + e.poids, 0) || 1;
  return solutions.map((s) => {
    const points = exigences.reduce((t, e) => t + e.poids * Math.max(0, Math.min(5, s.notes[e.id] ?? 0)), 0);
    const elimine = exigences.filter((e) => e.eliminatoire && (s.notes[e.id] ?? 0) < 3).map((e) => e.libelle);
    const cout = s.miseEnPlace + s.licenceAnnuelle * annees;
    return { id: s.id, nom: s.nom, score: Math.round((points / (poidsTotal * 5)) * 100), elimine, cout: Math.round(cout) };
  }).sort((a, b) => Number(a.elimine.length > 0) - Number(b.elimine.length > 0) || b.score - a.score || a.cout - b.cout);
}

export const ETAPES_TYPES = ["Cahier des charges validé", "Démonstrations et appel d'offres", "Choix et contrat", "Paramétrage et reprise des données", "Formation des utilisateurs", "Démarrage en parallèle", "Bascule définitive et bilan"];
