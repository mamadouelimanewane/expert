/**
 * Révision Comptable Assistée par IA — Contrôle des Comptes SYSCOHADA
 * Moteur TypeScript pur, sans dépendances externes.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type TypeAnomalieComptable =
  | "COMPTE_ATTENTE_NON_SOLDE"
  | "CLIENT_CREDITEUR"
  | "FOURNISSEUR_DEBITEUR"
  | "ECART_CA_TVA"
  | "RUPTURE_SEQUENCE_PIECES"
  | "SOLDE_ANORMAL"
  | "BENFORD_ANOMALIE"
  | "DOUBLON_FACTURE";

export interface LigneBalance {
  compte: string;
  libellé: string;
  soldeDebiteurXOF: number;
  soldeCréditeurXOF: number;
}

export interface ÉcritureJournal {
  numéro: number;
  date: string;
  compte: string;
  libellé: string;
  débitXOF: number;
  créditXOF: number;
}

export interface AnomalieComptable {
  type: TypeAnomalieComptable;
  compte: string;
  libellé: string;
  montantXOF: number;
  description: string;
  risque: "FAIBLE" | "MOYEN" | "ÉLEVÉ" | "CRITIQUE";
  recommandation: string;
}

export interface FeuilleTravailvaudit {
  référence: string;
  titre: string;
  anomalies: AnomalieComptable[];
  conclusion: string;
}

export interface RésultatRevisionComptable {
  anomalies: AnomalieComptable[];
  scoreQualitéComptable: number; // 0–100 (100 = aucune anomalie)
  comptesBenfordAnalysés: number;
  résumé: { critique: number; élevé: number; moyen: number; faible: number };
  feuillesTravail: FeuilleTravailvaudit[];
}

// ─── Analyseur Balance ────────────────────────────────────────────────────────

/**
 * Analyse une balance comptable SYSCOHADA et retourne les anomalies détectées.
 */
export function analyserBalance(lignes: LigneBalance[]): AnomalieComptable[] {
  const anomalies: AnomalieComptable[] = [];

  // Regrouper par préfixe pour détecter l'écart CA/TVA
  let caHT = 0;
  let tva4431 = 0;

  for (const ligne of lignes) {
    const compte = ligne.compte.trim();
    const debit = ligne.soldeDebiteurXOF ?? 0;
    const credit = ligne.soldeCréditeurXOF ?? 0;

    // Comptes 471/478 (attente) non soldés
    if (compte.startsWith("471") || compte.startsWith("478")) {
      const solde = Math.abs(debit - credit);
      if (solde > 0) {
        anomalies.push({
          type: "COMPTE_ATTENTE_NON_SOLDE",
          compte,
          libellé: ligne.libellé,
          montantXOF: solde,
          description: `Le compte d'attente ${compte} présente un solde non apuré de ${solde.toLocaleString("fr-FR")} XOF.`,
          risque: "ÉLEVÉ",
          recommandation:
            "Identifier la nature des opérations en suspens et procéder à leur imputation définitive avant la clôture.",
        });
      }
    }

    // Comptes 41x (clients) avec solde créditeur > 0
    if (compte.startsWith("41") && credit > debit) {
      const montant = credit - debit;
      anomalies.push({
        type: "CLIENT_CREDITEUR",
        compte,
        libellé: ligne.libellé,
        montantXOF: montant,
        description: `Le compte client ${compte} présente un solde créditeur anormal de ${montant.toLocaleString("fr-FR")} XOF.`,
        risque: "MOYEN",
        recommandation:
          "Vérifier l'existence d'avoirs non imputés, de paiements anticipés ou d'erreurs d'imputation. Reclasser en compte 419 si avance client.",
      });
    }

    // Comptes 40x (fournisseurs) avec solde débiteur > 0
    if (compte.startsWith("40") && debit > credit) {
      const montant = debit - credit;
      anomalies.push({
        type: "FOURNISSEUR_DEBITEUR",
        compte,
        libellé: ligne.libellé,
        montantXOF: montant,
        description: `Le compte fournisseur ${compte} présente un solde débiteur anormal de ${montant.toLocaleString("fr-FR")} XOF.`,
        risque: "MOYEN",
        recommandation:
          "Vérifier l'existence d'avances fournisseurs, de remboursements ou d'erreurs d'imputation. Reclasser en compte 409 si avance fournisseur.",
      });
    }

    // Comptes 70x pour approximer le CA HT
    if (compte.startsWith("70")) {
      caHT += credit - debit;
    }

    // Compte 4431 (TVA collectée)
    if (compte === "4431" || compte.startsWith("4431")) {
      tva4431 += credit - debit;
    }

    // Comptes 10-19 (capitaux propres) avec solde débiteur → SOLDE_ANORMAL
    const premierChiffre = parseInt(compte.substring(0, 2), 10);
    if (premierChiffre >= 10 && premierChiffre <= 19 && debit > credit) {
      const montant = debit - credit;
      anomalies.push({
        type: "SOLDE_ANORMAL",
        compte,
        libellé: ligne.libellé,
        montantXOF: montant,
        description: `Le compte de capitaux ${compte} présente un solde débiteur anormal de ${montant.toLocaleString("fr-FR")} XOF.`,
        risque: "MOYEN",
        recommandation:
          "Les comptes de capitaux (classe 1) doivent normalement présenter un solde créditeur. Vérifier les écritures de constitution, de réduction de capital ou de pertes cumulées.",
      });
    }
  }

  // Vérification ECART_CA_TVA : TVA collectée devrait représenter ~18% du CA HT (norme UEMOA)
  if (caHT > 0 && tva4431 > 0) {
    const tauxTVAAttendu = 0.18;
    const tvaAttendue = caHT * tauxTVAAttendu;
    const écart = Math.abs(tva4431 - tvaAttendue);
    const pourcentageÉcart = écart / tvaAttendue;
    if (pourcentageÉcart > 0.3) {
      anomalies.push({
        type: "ECART_CA_TVA",
        compte: "4431",
        libellé: "TVA collectée",
        montantXOF: écart,
        description: `Écart significatif entre la TVA collectée (${tva4431.toLocaleString("fr-FR")} XOF) et la TVA attendue sur CA HT (${tvaAttendue.toLocaleString("fr-FR")} XOF). Écart : ${(pourcentageÉcart * 100).toFixed(1)}%.`,
        risque: "ÉLEVÉ",
        recommandation:
          "Rapprocher la TVA collectée avec le chiffre d'affaires HT. Vérifier les opérations exonérées, les avoirs et les régularisations de TVA.",
      });
    }
  }

  return anomalies;
}

// ─── Analyseur Séquence Pièces ────────────────────────────────────────────────

/**
 * Détecte les ruptures de séquence dans la numérotation des pièces comptables.
 */
export function analyserSéquencePièces(
  écritures: ÉcritureJournal[]
): AnomalieComptable[] {
  const anomalies: AnomalieComptable[] = [];
  if (écritures.length < 2) return anomalies;

  // Trier par numéro de pièce
  const triées = [...écritures].sort((a, b) => a.numéro - b.numéro);

  for (let i = 0; i < triées.length - 1; i++) {
    const courant = triées[i];
    const suivant = triées[i + 1];
    if (suivant.numéro - courant.numéro > 1) {
      const premierManquant = courant.numéro + 1;
      const dernierManquant = suivant.numéro - 1;
      const description =
        premierManquant === dernierManquant
          ? `Pièce n°${premierManquant} absente dans le journal (trou entre n°${courant.numéro} et n°${suivant.numéro}).`
          : `Pièces n°${premierManquant} à n°${dernierManquant} absentes dans le journal (trou entre n°${courant.numéro} et n°${suivant.numéro}).`;
      anomalies.push({
        type: "RUPTURE_SEQUENCE_PIECES",
        compte: courant.compte,
        libellé: `Trou séquence : n°${premierManquant}${premierManquant !== dernierManquant ? `-${dernierManquant}` : ""}`,
        montantXOF: 0,
        description,
        risque: "MOYEN",
        recommandation:
          "Justifier l'absence des pièces manquantes (annulation, pièce d'extourne). En l'absence de justification, le trou constitue un risque d'intégrité du journal.",
      });
    }
  }

  return anomalies;
}

// ─── Analyseur Benford ────────────────────────────────────────────────────────

/** Distribution théorique de Benford pour les chiffres 1 à 9 (en %) */
const BENFORD_DISTRIBUTION = [30.1, 17.6, 12.5, 9.7, 7.9, 6.7, 5.8, 5.1, 4.6];

/**
 * Extrait le premier chiffre significatif d'un montant.
 * Retourne null si le montant est 0 ou invalide.
 */
function premierChiffreSignificatif(montant: number): number | null {
  if (!montant || montant === 0) return null;
  const abs = Math.abs(montant);
  const premier = parseInt(String(abs).replace(".", "").replace(",", "").trimStart().replace(/^0+/, "")[0], 10);
  if (isNaN(premier) || premier < 1 || premier > 9) return null;
  return premier;
}

/**
 * Analyse la distribution des premiers chiffres significatifs selon la loi de Benford.
 */
export function analyserBenford(
  écritures: ÉcritureJournal[]
): AnomalieComptable[] {
  const anomalies: AnomalieComptable[] = [];
  const compteurs: number[] = new Array(10).fill(0); // index 1-9
  let total = 0;

  for (const écriture of écritures) {
    for (const montant of [écriture.débitXOF, écriture.créditXOF]) {
      if (montant > 0) {
        const chiffre = premierChiffreSignificatif(montant);
        if (chiffre !== null) {
          compteurs[chiffre]++;
          total++;
        }
      }
    }
  }

  if (total < 20) return anomalies; // Échantillon trop petit pour Benford

  for (let chiffre = 1; chiffre <= 9; chiffre++) {
    const fréquenceObservée = (compteurs[chiffre] / total) * 100;
    const fréquenceAttendue = BENFORD_DISTRIBUTION[chiffre - 1];
    if (fréquenceObservée > fréquenceAttendue * 1.5) {
      anomalies.push({
        type: "BENFORD_ANOMALIE",
        compte: "JOURNAL",
        libellé: `Chiffre significatif ${chiffre} surreprésenté`,
        montantXOF: 0,
        description: `Le chiffre ${chiffre} apparaît en premier position dans ${fréquenceObservée.toFixed(1)}% des montants (attendu : ${fréquenceAttendue}%). Sur ${total} montants analysés, ${compteurs[chiffre]} commencent par ${chiffre}.`,
        risque: "ÉLEVÉ",
        recommandation: `Investiguer les écritures dont le montant commence par ${chiffre}. Une surreprésentation peut indiquer des montants artificiellement créés (fraude, arrondis systématiques ou erreurs de saisie).`,
      });
    }
  }

  return anomalies;
}

// ─── Révision complète ────────────────────────────────────────────────────────

export function detecterDoublonsFactures(
  écritures: ÉcritureJournal[]
): AnomalieComptable[] {
  const anomalies: AnomalieComptable[] = [];
  const vus = new Map<string, ÉcritureJournal>();

  for (const e of écritures) {
    if (!e.compte.startsWith("40") && !e.compte.startsWith("41")) continue;
    const montant = e.débitXOF > 0 ? e.débitXOF : e.créditXOF;
    if (montant <= 0) continue;
    const cle = `${e.compte}::${montant}`;
    const precedent = vus.get(cle);
    if (precedent) {
      anomalies.push({
        type: "DOUBLON_FACTURE",
        compte: e.compte,
        libellé: e.libellé,
        montantXOF: montant,
        description: `Doublon potentiel détecté entre la pièce #${precedent.numéro} (${precedent.date}) et #${e.numéro} (${e.date}) pour ${montant.toLocaleString("fr-FR")} XOF.`,
        risque: "ÉLEVÉ",
        recommandation:
          "Vérifier les pièces justificatives originales pour écarter une double comptabilisation ou un double règlement.",
      });
    } else {
      vus.set(cle, e);
    }
  }
  return anomalies;
}

/**
 * Réalise une révision comptable complète : balance + séquence + Benford + doublons.
 */
export function réaliserRevisionComptable(
  balance: LigneBalance[],
  écritures: ÉcritureJournal[]
): RésultatRevisionComptable {
  const anomaliesBalance = analyserBalance(balance);
  const anomaliesSéquence = analyserSéquencePièces(écritures);
  const anomaliesBenford = analyserBenford(écritures);
  const anomaliesDoublons = detecterDoublonsFactures(écritures);

  const toutes: AnomalieComptable[] = [
    ...anomaliesBalance,
    ...anomaliesSéquence,
    ...anomaliesBenford,
    ...anomaliesDoublons,
  ];

  // Comptage par niveau de risque
  const résumé = { critique: 0, élevé: 0, moyen: 0, faible: 0 };
  for (const a of toutes) {
    if (a.risque === "CRITIQUE") résumé.critique++;
    else if (a.risque === "ÉLEVÉ") résumé.élevé++;
    else if (a.risque === "MOYEN") résumé.moyen++;
    else résumé.faible++;
  }

  // Score qualité comptable
  const scoreQualitéComptable = Math.max(
    0,
    100 -
      résumé.critique * 25 -
      résumé.élevé * 10 -
      résumé.moyen * 5 -
      résumé.faible * 2
  );

  // Nombre de comptes analysés pour Benford
  const comptesBenfordAnalysés = écritures.length;

  // Feuilles de travail
  const anomaliesAttente = anomaliesBalance.filter(
    (a) => a.type === "COMPTE_ATTENTE_NON_SOLDE" || a.type === "ECART_CA_TVA" || a.type === "SOLDE_ANORMAL"
  );
  const anomaliesTiers = anomaliesBalance.filter(
    (a) => a.type === "CLIENT_CREDITEUR" || a.type === "FOURNISSEUR_DEBITEUR"
  );
  const anomaliesJournal = [...anomaliesSéquence, ...anomaliesBenford];

  const feuillesTravail: FeuilleTravailvaudit[] = [
    {
      référence: "F-ATT-01",
      titre: "Comptes d'attente",
      anomalies: anomaliesAttente,
      conclusion:
        anomaliesAttente.length === 0
          ? "Aucun compte d'attente non soldé ni anomalie de capitaux détecté. Situation satisfaisante."
          : `${anomaliesAttente.length} anomalie(s) détectée(s) sur les comptes d'attente et de capitaux. Des régularisations sont nécessaires avant clôture.`,
    },
    {
      référence: "F-TRS-02",
      titre: "Anomalies de tiers",
      anomalies: anomaliesTiers,
      conclusion:
        anomaliesTiers.length === 0
          ? "Aucune anomalie de solde sur les comptes clients et fournisseurs. Situation satisfaisante."
          : `${anomaliesTiers.length} anomalie(s) de tiers détectée(s). Revue des comptes clients créditeurs et fournisseurs débiteurs recommandée.`,
    },
    {
      référence: "F-JNL-03",
      titre: "Intégrité du journal",
      anomalies: anomaliesJournal,
      conclusion:
        anomaliesJournal.length === 0
          ? "Séquence de pièces intacte et distribution Benford conforme. Journal comptable intègre."
          : `${anomaliesJournal.length} anomalie(s) d'intégrité détectée(s) dans le journal. Vérifier les trous de numérotation et les distributions de montants suspects.`,
    },
  ];

  return {
    anomalies: toutes,
    scoreQualitéComptable,
    comptesBenfordAnalysés,
    résumé,
    feuillesTravail,
  };
}
