/**
 * Moteur du Cockpit Client 360 Simplifié — Interface d'Accueil Intuitive (Pennylane / Ramp Inspired)
 * Conçu pour une adoption immédiate par les dirigeants de PME et les collaborateurs de cabinet :
 * Synthèse financière en 4 chiffres clés, météo fiscale UEMOA/CEMAC, calendrier des échéances,
 * et file d'actions prioritaires "À Faire Aujourd'hui".
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export interface EcheanceFiscaleSociale {
  id: string;
  intitule: string;
  type: "TVA" | "BRS" | "CNPS_CSS" | "IS_ACOMPTE" | "LIASSE_FISCALE";
  dateEcheance: string; // YYYY-MM-DD
  joursRestants: number;
  montantEstimeXOF?: number;
  statut: "URGENT_MOINS_3J" | "IMMINENT_MOINS_7J" | "EN_ATTENTE" | "SOUMIS";
  urlAction: string;
}

export interface ActionPrioritaireCockpit {
  id: string;
  titre: string;
  description: string;
  priorite: "HAUTE" | "MOYENNE" | "BASSE";
  pilier: "COMPTABILITE" | "FISCALITE" | "AUDIT" | "SOCIAL" | "TRESORERIE";
  urlRedirection: string;
  texteBouton: string;
}

export interface DonneesCockpitClientInput {
  raisonSociale: string;
  formeJuridique: string;
  pays: string;
  drapeau: string;
  devise: "XOF" | "XAF";
  regimeFiscal: string;
  soldeBanqueXOF: number;
  soldeCaisseXOF: number;
  soldeMobileMoneyXOF: number;
  chiffreAffairesMoisXOF: number;
  chiffreAffairesMoisPrecedentXOF: number;
  creancesClientsTotalXOF: number;
  creancesClientsEnRetardXOF: number;
  dettesFournisseursTotalXOF: number;
  dettesFournisseursEchuesXOF: number;
  nombreEcrituresEnAttente471: number;
  rapprochementBancaireAJour: boolean;
  dateClotureExercice: string;
  dateDuJour: string; // YYYY-MM-DD
}

export interface SyntheseCockpitClient {
  client: DonneesCockpitClientInput;
  tresorerieGlobaleDisponibleXOF: number;
  evolutionCAMensuelPct: number;
  tauxCreancesEnRetardPct: number;
  nombreEcheancesUrgentes: number;
  meteoConformite: "AU_VERT" | "VIGILANCE" | "ACTION_REQUISE";
  echeancesImminentes: EcheanceFiscaleSociale[];
  actionsPrioritairesAFaire: ActionPrioritaireCockpit[];
}

export function calculerSyntheseCockpit(
  input: DonneesCockpitClientInput
): SyntheseCockpitClient {
  // 1. Trésorerie globale immédiatement disponible
  const tresorerieGlobaleDisponibleXOF =
    input.soldeBanqueXOF + input.soldeCaisseXOF + input.soldeMobileMoneyXOF;

  // 2. Évolution du CA mensuel
  const evoCA =
    input.chiffreAffairesMoisPrecedentXOF > 0
      ? Math.round(
          ((input.chiffreAffairesMoisXOF - input.chiffreAffairesMoisPrecedentXOF) /
            input.chiffreAffairesMoisPrecedentXOF) *
            10000
        ) / 100
      : 0;

  // 3. Taux d'impayés clients
  const tauxImpayes =
    input.creancesClientsTotalXOF > 0
      ? Math.round(
          (input.creancesClientsEnRetardXOF / input.creancesClientsTotalXOF) *
            10000
        ) / 100
      : 0;

  // 4. Génération intelligente des échéances fiscales du mois
  const dateToday = new Date(input.dateDuJour);
  const currentYear = dateToday.getFullYear();
  const currentMonth = dateToday.getMonth(); // 0-indexed

  // Échéance TVA standard UEMOA : le 15 du mois
  const dateTVA = new Date(Date.UTC(currentYear, currentMonth, 15));
  const diffJoursTVA = Math.round(
    (dateTVA.getTime() - dateToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Échéance Déclarations Sociales (CNPS/CSS) : le 15 du mois
  const dateSociale = new Date(Date.UTC(currentYear, currentMonth, 15));
  const diffJoursSocial = Math.round(
    (dateSociale.getTime() - dateToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Échéance Retenue à la source BRS : le 15 du mois
  const dateBRS = new Date(Date.UTC(currentYear, currentMonth, 15));
  const diffJoursBRS = Math.round(
    (dateBRS.getTime() - dateToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  const formatStatut = (diff: number): EcheanceFiscaleSociale["statut"] => {
    if (diff <= 3) return "URGENT_MOINS_3J";
    if (diff <= 7) return "IMMINENT_MOINS_7J";
    return "EN_ATTENTE";
  };

  const echeances: EcheanceFiscaleSociale[] = [
    {
      id: "ECH-TVA",
      intitule: `Déclaration & Paiement TVA (${input.pays})`,
      type: "TVA",
      dateEcheance: dateTVA.toISOString().split("T")[0],
      joursRestants: Math.max(0, diffJoursTVA),
      statut: formatStatut(diffJoursTVA),
      urlAction: "/fiscalite/tva-uemoa",
    },
    {
      id: "ECH-CNPS",
      intitule: "Cotisations Sociales Salariés (CNPS / CSS)",
      type: "CNPS_CSS",
      dateEcheance: dateSociale.toISOString().split("T")[0],
      joursRestants: Math.max(0, diffJoursSocial),
      statut: formatStatut(diffJoursSocial),
      urlAction: "/declarations",
    },
    {
      id: "ECH-BRS",
      intitule: "Bordereau de Retenue à la Source (BRS)",
      type: "BRS",
      dateEcheance: dateBRS.toISOString().split("T")[0],
      joursRestants: Math.max(0, diffJoursBRS),
      statut: formatStatut(diffJoursBRS),
      urlAction: "/fiscalite/attestation-brs",
    },
  ];

  const nbUrgentes = echeances.filter((e) => e.statut === "URGENT_MOINS_3J").length;

  // 5. Actions prioritaires concrètes "À Faire Aujourd'hui"
  const actions: ActionPrioritaireCockpit[] = [];

  if (!input.rapprochementBancaireAJour) {
    actions.push({
      id: "ACT-RAPPROCHEMENT",
      titre: "Finaliser le Rapprochement Bancaire du mois",
      description: "Des mouvements bancaires récents nécessitent un lettrage avec les factures justificatives.",
      priorite: "HAUTE",
      pilier: "COMPTABILITE",
      urlRedirection: "/comptabilite/rapprochement-bancaire",
      texteBouton: "Rapprocher les flux",
    });
  }

  if (input.nombreEcrituresEnAttente471 > 0) {
    actions.push({
      id: "ACT-SUSPENS-471",
      titre: `${input.nombreEcrituresEnAttente471} écriture(s) en compte d'attente (471)`,
      description: "Pièces justificatives ou affectations analytiques manquantes à clarifier avec le client.",
      priorite: "MOYENNE",
      pilier: "COMPTABILITE",
      urlRedirection: "/comptabilite/auxiliaire",
      texteBouton: "Régulariser les suspends",
    });
  }

  if (input.creancesClientsEnRetardXOF > 0) {
    actions.push({
      id: "ACT-RECOUVREMENT",
      titre: `Relancer ${input.creancesClientsEnRetardXOF.toLocaleString("fr-FR")} ${input.devise} de factures en retard`,
      description: "Déclencher la relance automatique WhatsApp / Email et le paiement Mobile Money Wave/Orange.",
      priorite: "HAUTE",
      pilier: "TRESORERIE",
      urlRedirection: "/accompagnement/recouvrement",
      texteBouton: "Ouvrir le cockpit de relance",
    });
  }

  // Action permanente d'optimisation
  actions.push({
    id: "ACT-CUTOFF-PLAQ",
    titre: "Préparer la Plaquette Annuelle des Comptes (ISRE 2400)",
    description: "Éditer le rapport exécutif pour le Conseil d'Administration et les partenaires financiers.",
    priorite: "BASSE",
    pilier: "COMPTABILITE",
    urlRedirection: "/reporting/plaquette-annuelle",
    texteBouton: "Consulter la plaquette",
  });

  // Météo globale
  let meteo: SyntheseCockpitClient["meteoConformite"] = "AU_VERT";
  if (nbUrgentes > 0 || !input.rapprochementBancaireAJour || tauxImpayes > 25) {
    meteo = "VIGILANCE";
    if (tresorerieGlobaleDisponibleXOF < 0 || nbUrgentes >= 2) {
      meteo = "ACTION_REQUISE";
    }
  }

  return {
    client: input,
    tresorerieGlobaleDisponibleXOF,
    evolutionCAMensuelPct: evoCA,
    tauxCreancesEnRetardPct: tauxImpayes,
    nombreEcheancesUrgentes: nbUrgentes,
    meteoConformite: meteo,
    echeancesImminentes: echeances,
    actionsPrioritairesAFaire: actions,
  };
}
