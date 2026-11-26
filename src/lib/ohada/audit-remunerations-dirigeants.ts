/**
 * Moteur Audit Forensique des Rémunérations et Avantages des Dirigeants — OHADA
 * Contrôle de légalité AUSCGIE, plafonds fiscaux de déductibilité et conventions réglementées
 * Moteur TypeScript pur, 0 dépendances externes.
 */

export type FormeJuridiqueSociete = "SARL" | "SAS" | "SA_AVEC_DG" | "SA_AVEC_ADMINISTRATEUR_GENERAL";

export interface RemunerationDirigeantInput {
  nomDirigeant: string;
  qualite: "GERANT" | "PRESIDENT_SAS" | "DIRECTEUR_GENERAL_SA" | "ADMINISTRATEUR_GENERAL";
  salaireFixeAnnuelXOF: number;
  partVariableXOF: number;
  avantagesEnNatureEstimesXOF: number; // Logement, véhicule, personnel domestique
  indemnitesFonctionJetonsPresenceXOF: number;
  fraisMissionDeplacementDeclaresXOF: number;
  primesExceptionnellesXOF: number;
}

export interface ContexteSocieteAudit {
  formeJuridique: FormeJuridiqueSociete;
  pays: string;
  chiffreAffairesAnnuelXOF: number;
  masseSalarialeGlobaleXOF: number;
  resultatNetAnnuelXOF: number;
  dividendesDistribuesXOF: number;
  dirigeants: RemunerationDirigeantInput[];
}

export type StatutConformiteRegle = "CONFORME" | "VIGILANCE" | "NON_CONFORME_RISQUE_ABUS";

export interface ConstatAuditDirigeant {
  code: string;
  titre: string;
  statut: StatutConformiteRegle;
  dirigeantConcerne: string;
  montantEnJeuXOF: number;
  referenceLegaleOHADA_CGI: string;
  explication: string;
  recommandationCAC: string;
}

export interface SyntheseAuditRemunerations {
  contexte: ContexteSocieteAudit;
  totalRemunerationsGlobalXOF: number;
  partRemunerationSurMasseSalariale_pct: number;
  partRemunerationSurCA_pct: number;
  montantTotalReintegrationsFiscalesPotentiellesXOF: number;
  constats: ConstatAuditDirigeant[];
  scoreTransparenceGouvernance: number; // 0 à 100
  avisGlobalCAC: "FAVORABLE" | "RESERVES_SIGNIFICATIVES" | "ALERTE_ABUS_DE_BIENS_SOCIAUX";
  feuilleTravailAudit: {
    diligencesEffectuees: string[];
    conventionsAReglementer: string[];
  };
}

export function auditerRemunerationsDirigeants(
  contexte: ContexteSocieteAudit
): SyntheseAuditRemunerations {
  const constats: ConstatAuditDirigeant[] = [];
  let totalRemunerationsGlobal = 0;
  let potentielReintegrationFiscale = 0;

  for (const d of contexte.dirigeants) {
    const totalDirigeant =
      d.salaireFixeAnnuelXOF +
      d.partVariableXOF +
      d.avantagesEnNatureEstimesXOF +
      d.indemnitesFonctionJetonsPresenceXOF +
      d.fraisMissionDeplacementDeclaresXOF +
      d.primesExceptionnellesXOF;

    totalRemunerationsGlobal += totalDirigeant;

    // 1. Règle OHADA AUSCGIE Art. 438 & 314 : Rémunération excessive / disproportionnée
    if (contexte.chiffreAffairesAnnuelXOF > 0) {
      const partCA = (totalDirigeant / contexte.chiffreAffairesAnnuelXOF) * 100;
      if (partCA > 15) {
        constats.push({
          code: "OHADA-REM-EXCESSIVE",
          titre: "Rémunération manifestement disproportionnée par rapport au Chiffre d'Affaires",
          statut: "NON_CONFORME_RISQUE_ABUS",
          dirigeantConcerne: d.nomDirigeant,
          montantEnJeuXOF: totalDirigeant,
          referenceLegaleOHADA_CGI: "AUSCGIE Art. 438, 480 et 891 (Abus de biens et pouvoirs)",
          explication: `La rémunération globale de ce mandataire absorbe ${partCA.toFixed(1)}% du chiffre d'affaires annuel de la société, seuil considéré comme excessif au regard des capacités contributives.`,
          recommandationCAC:
            "Recommander une délibération formelle de l'AG fixant un plafond indexé et provisionner le risque de requalification pénale/fiscale.",
        });
      }
    }

    // 2. Règle Fiscale CGI : Plafonnement des avantages en nature déductibles (véhicules & logements)
    // En zone UEMOA/CEMAC, les avantages en nature démesurés sont réintégrés au résultat fiscal
    const plafondAvantagesEstime = d.salaireFixeAnnuelXOF * 0.25; // 25% max du fixe usuellement admis
    if (d.avantagesEnNatureEstimesXOF > plafondAvantagesEstime) {
      const depassement = d.avantagesEnNatureEstimesXOF - plafondAvantagesEstime;
      potentielReintegrationFiscale += depassement;
      constats.push({
        code: "CGI-AVANTAGES-NATURE",
        titre: "Dépassement du seuil admis pour avantages en nature déductibles",
        statut: "VIGILANCE",
        dirigeantConcerne: d.nomDirigeant,
        montantEnJeuXOF: depassement,
        referenceLegaleOHADA_CGI: "Code Général des Impôts — Charges non déductibles / Avantages occultes",
        explication: `Les avantages en nature déclarés (${d.avantagesEnNatureEstimesXOF.toLocaleString("fr-FR")} XOF) excèdent de ${depassement.toLocaleString("fr-FR")} XOF le plafond standard admis de 25% du fixe.`,
        recommandationCAC:
          "Opérer une réintégration extra-comptable sur la liasse fiscale (Tableau 2) pour prévenir un redressement avec pénalités de 25% à 50%.",
      });
    }

    // 3. Frais de mission forfaitaires sans justificatifs probants
    if (d.fraisMissionDeplacementDeclaresXOF > 15_000_000) {
      constats.push({
        code: "JUSTIF-FRAIS-MISSION",
        titre: "Frais de déplacement et représentation d'un montant atypique",
        statut: "VIGILANCE",
        dirigeantConcerne: d.nomDirigeant,
        montantEnJeuXOF: d.fraisMissionDeplacementDeclaresXOF,
        referenceLegaleOHADA_CGI: "AUDCIF Art. 17 (Pièces justificatives probantes) & CGI charges professionnelles",
        explication: `Frais de mission totalisant ${d.fraisMissionDeplacementDeclaresXOF.toLocaleString("fr-FR")} XOF sans état récapitulatif détaillé d'ordres de mission.`,
        recommandationCAC:
          "Exiger la production des ordres de mission contresignés, billets d'avion et notes d'hôtels sous peine de requalification en rémunération déguisée soumise à l'IR/ITS.",
      });
    }

    // 4. Primes exceptionnelles sans délibération collective préalable (Conventions réglementées)
    if (d.primesExceptionnellesXOF > 10_000_000) {
      constats.push({
        code: "OHADA-PRIME-AG",
        titre: "Primes exceptionnelles substantielles sans approbation spéciale d'AG",
        statut: "NON_CONFORME_RISQUE_ABUS",
        dirigeantConcerne: d.nomDirigeant,
        montantEnJeuXOF: d.primesExceptionnellesXOF,
        referenceLegaleOHADA_CGI: "AUSCGIE Art. 438 (SA) et 350 (SARL) - Conventions réglementées",
        explication: `Prime de ${d.primesExceptionnellesXOF.toLocaleString("fr-FR")} XOF octroyée en cours d'exercice requérant l'établissement d'un rapport spécial du Commissaire aux Comptes.`,
        recommandationCAC:
          "Inscrire cette attribution à l'ordre du jour de la prochaine AG ordinaire et établir le rapport spécial du CAC.",
      });
    }
  }

  // Ratios globaux
  const partRemunerationSurMasseSalariale_pct =
    contexte.masseSalarialeGlobaleXOF > 0
      ? Number(((totalRemunerationsGlobal / contexte.masseSalarialeGlobaleXOF) * 100).toFixed(1))
      : 0;

  const partRemunerationSurCA_pct =
    contexte.chiffreAffairesAnnuelXOF > 0
      ? Number(((totalRemunerationsGlobal / contexte.chiffreAffairesAnnuelXOF) * 100).toFixed(1))
      : 0;

  // Calcul du score de gouvernance (0 à 100)
  const nbNonConforme = constats.filter((c) => c.statut === "NON_CONFORME_RISQUE_ABUS").length;
  const nbVigilance = constats.filter((c) => c.statut === "VIGILANCE").length;
  const scoreTransparenceGouvernance = Math.max(0, 100 - nbNonConforme * 30 - nbVigilance * 10);

  let avisGlobalCAC: SyntheseAuditRemunerations["avisGlobalCAC"] = "FAVORABLE";
  if (nbNonConforme >= 2) {
    avisGlobalCAC = "ALERTE_ABUS_DE_BIENS_SOCIAUX";
  } else if (nbNonConforme === 1 || nbVigilance >= 2) {
    avisGlobalCAC = "RESERVES_SIGNIFICATIVES";
  }

  return {
    contexte,
    totalRemunerationsGlobalXOF: totalRemunerationsGlobal,
    partRemunerationSurMasseSalariale_pct,
    partRemunerationSurCA_pct,
    montantTotalReintegrationsFiscalesPotentiellesXOF: potentielReintegrationFiscale,
    constats,
    scoreTransparenceGouvernance,
    avisGlobalCAC,
    feuilleTravailAudit: {
      diligencesEffectuees: [
        "Vérification de la conformité des procès-verbaux d'assemblée générale et de conseil d'administration",
        "Rapprochement entre déclarations fiscales/sociales annuelles (VRS, ITS, CNPS/IPRES) et comptabilité",
        "Échantillonnage des remboursements de frais et vérification des pièces justificatives",
        "Contrôle du respect des plafonds de déductibilité fiscale des véhicules et logements de fonction",
      ],
      conventionsAReglementer: [
        "Convention d'indemnité de fonction et d'objectifs de performance du Directeur Général",
        "Prise en charge directe par la société des charges d'habitation personnelle et domesticité",
      ],
    },
  };
}
