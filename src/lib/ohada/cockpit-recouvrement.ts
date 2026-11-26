// Cockpit Recouvrement & Lettrage Mobile Money — OHADA 360
// Module E1 : Moteur pur TypeScript, 0 dépendances externes

export type StatutRelance =
  | "PREMIER_RAPPEL"
  | "SECOND_RAPPEL"
  | "MISE_EN_DEMEURE"
  | "CONTENTIEUX";

export type CanalRelance = "WHATSAPP" | "EMAIL" | "SMS" | "COURRIER_AR";

export type StatutFacture =
  | "ECHUE"
  | "PARTIELLEMENT_PAYEE"
  | "IMPAYEE_90J"
  | "CONTENTIEUX";

export type OpérateurMobileMoney =
  | "WAVE"
  | "ORANGE_MONEY"
  | "MTN_MOMO"
  | "MOOV_MONEY"
  | "FREE_MONEY";

export interface FactureImpayée {
  numéroFacture: string;
  clientNom: string;
  clientTéléphone?: string;
  clientEmail?: string;
  montantTTCXOF: number;
  montantPayéXOF: number;
  dateÉchéance: string; // ISO date
  dateAujourdhui: string; // ISO date
}

export interface ScénarioRelance {
  facture: FactureImpayée;
  joursDeRetard: number;
  montantRestantXOF: number;
  statutRelance: StatutRelance;
  canauxRecommandés: CanalRelance[];
  messageMobile: string; // SMS/WhatsApp court (< 160 caractères)
  messageEmail: string; // Corps complet
  lienPaiementMobileMoney: string; // URL simulée Wave
  odLettrageComptable: OdLettrage[];
  priorité: 1 | 2 | 3; // 1 = urgence max
}

export interface OdLettrage {
  compte: string;
  libellé: string;
  débitXOF: number;
  créditXOF: number;
}

export interface RésultatCockpitRecouvrement {
  scénarios: ScénarioRelance[];
  totalImpayéXOF: number;
  totalEnRetardXOF: number;
  dsoMoyen: number; // Days Sales Outstanding
  tauxRecouvrement: number; // % du total facturé
  alertesTrésorerie: string[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatXOF(montant: number): string {
  return new Intl.NumberFormat("fr-FR").format(Math.round(montant));
}

function formatDate(isoDate: string): string {
  // Convertit "2026-10-15" → "15/10/2026"
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// ─── Fonctions principales ───────────────────────────────────────────────────

/**
 * Calcule le nombre de jours de retard entre la date d'échéance et aujourd'hui.
 * Retourne 0 si la facture n'est pas encore échue.
 */
export function calculerJoursRetard(
  dateÉchéance: string,
  dateAujourdhui: string
): number {
  const échéance = new Date(dateÉchéance);
  const aujd = new Date(dateAujourdhui);
  const diffMs = aujd.getTime() - échéance.getTime();
  const diffJours = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, diffJours);
}

/**
 * Détermine le statut de relance en fonction du nombre de jours de retard.
 */
export function déterminerStatutRelance(joursRetard: number): StatutRelance {
  if (joursRetard <= 30) return "PREMIER_RAPPEL";
  if (joursRetard <= 60) return "SECOND_RAPPEL";
  if (joursRetard <= 90) return "MISE_EN_DEMEURE";
  return "CONTENTIEUX";
}

/**
 * Génère les OD de lettrage comptable OHADA.
 * - Débit 512 Banque si montantPayé > 0
 * - Crédit 411 Clients pour montantPayé
 * - Si reste impayé → Débit 416 Clients douteux + Crédit 411 (solde restant)
 */
function générerOdLettrage(
  montantPayéXOF: number,
  montantRestantXOF: number,
  clientNom: string
): OdLettrage[] {
  const od: OdLettrage[] = [];

  if (montantPayéXOF > 0) {
    od.push({
      compte: "512",
      libellé: `Encaissement partiel — ${clientNom}`,
      débitXOF: montantPayéXOF,
      créditXOF: 0,
    });
    od.push({
      compte: "411",
      libellé: `Lettrage client — ${clientNom}`,
      débitXOF: 0,
      créditXOF: montantPayéXOF,
    });
  }

  if (montantRestantXOF > 0) {
    od.push({
      compte: "416",
      libellé: `Transfert clients douteux — ${clientNom}`,
      débitXOF: montantRestantXOF,
      créditXOF: 0,
    });
    od.push({
      compte: "411",
      libellé: `Solde impayé — ${clientNom}`,
      débitXOF: 0,
      créditXOF: montantRestantXOF,
    });
  }

  return od;
}

/**
 * Génère le message email formel adapté au statut de relance.
 */
function générerMessageEmail(
  facture: FactureImpayée,
  statutRelance: StatutRelance,
  montantRestantXOF: number,
  lienPaiement: string
): string {
  const montantStr = formatXOF(montantRestantXOF);
  const dateÉch = formatDate(facture.dateÉchéance);
  const numFact = facture.numéroFacture;

  const objet: Record<StatutRelance, string> = {
    PREMIER_RAPPEL: `1er rappel — Facture ${numFact} arrivée à échéance`,
    SECOND_RAPPEL: `2ème rappel — Facture ${numFact} impayée`,
    MISE_EN_DEMEURE: `MISE EN DEMEURE — Facture ${numFact} — Action requise`,
    CONTENTIEUX: `CONTENTIEUX — Facture ${numFact} — Dernier avertissement avant poursuite judiciaire`,
  };

  const corps: Record<StatutRelance, string> = {
    PREMIER_RAPPEL: `Madame, Monsieur,

Sauf erreur de notre part, nous constatons que la facture n°${numFact} d'un montant de ${montantStr} FCFA, échue le ${dateÉch}, n'a pas encore été réglée.

Nous vous invitons à procéder au règlement de cette somme dans les meilleurs délais en utilisant le lien de paiement ci-dessous :
${lienPaiement}

Si ce règlement a déjà été effectué, nous vous remercions de bien vouloir nous en informer afin de mettre à jour votre dossier.

Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.`,

    SECOND_RAPPEL: `Madame, Monsieur,

Malgré notre précédent rappel, nous constatons que la facture n°${numFact} d'un montant de ${montantStr} FCFA, échue le ${dateÉch}, reste toujours impayée.

Nous vous prions instamment de bien vouloir régulariser cette situation dans un délai de 15 jours à compter de la réception du présent courrier.

Lien de paiement sécurisé : ${lienPaiement}

À défaut de règlement dans ce délai, nous nous verrons contraints d'envisager des mesures plus formelles.

Veuillez agréer, Madame, Monsieur, nos salutations distinguées.`,

    MISE_EN_DEMEURE: `Madame, Monsieur,

Par la présente, nous vous mettons formellement en demeure de régler sans délai la somme de ${montantStr} FCFA correspondant à la facture n°${numFact} échue le ${dateÉch}.

Conformément aux dispositions de l'Acte Uniforme OHADA portant organisation des procédures simplifiées de recouvrement, vous disposez d'un délai de 8 jours pour procéder à ce règlement.

Lien de paiement : ${lienPaiement}

À défaut, nous nous réservons le droit d'engager sans autre préavis toutes procédures judiciaires utiles à la récupération de notre créance, à vos frais et risques.

Veuillez agréer, Madame, Monsieur, nos salutations.`,

    CONTENTIEUX: `Madame, Monsieur,

Nous avons le regret de vous informer que la facture n°${numFact} d'un montant de ${montantStr} FCFA, échue le ${dateÉch}, n'a toujours pas été honorée malgré nos multiples relances.

DERNIER AVERTISSEMENT : Sans règlement sous 48 heures via ${lienPaiement}, nous transmettrons ce dossier à notre conseil juridique pour engagement d'une procédure d'injonction de payer devant le tribunal compétent, conformément à l'Acte Uniforme OHADA sur les procédures de recouvrement.

Les frais de procédure et pénalités de retard seront mis à votre charge.

Veuillez agréer, Madame, Monsieur, nos salutations.`,
  };

  return `Objet : ${objet[statutRelance]}\n\n${corps[statutRelance]}`;
}

/**
 * Génère le scénario de relance complet pour une facture impayée.
 */
export function générerScénarioRelance(
  facture: FactureImpayée
): ScénarioRelance {
  const joursDeRetard = calculerJoursRetard(
    facture.dateÉchéance,
    facture.dateAujourdhui
  );
  const montantRestantXOF = Math.max(
    0,
    facture.montantTTCXOF - facture.montantPayéXOF
  );
  const statutRelance = déterminerStatutRelance(joursDeRetard);

  // Canaux recommandés
  const canauxRecommandés: CanalRelance[] = ["WHATSAPP", "EMAIL"];
  if (
    statutRelance === "MISE_EN_DEMEURE" ||
    statutRelance === "CONTENTIEUX"
  ) {
    canauxRecommandés.push("COURRIER_AR");
  }

  // Lien de paiement Mobile Money
  const lienPaiementMobileMoney = `https://pay.wave.com/m/cabinet?ref=${facture.numéroFacture}&amount=${montantRestantXOF}`;

  // Message mobile (< 160 caractères)
  const msgBrut = `Rappel paiement Fre ${formatXOF(montantRestantXOF)} XOF - Fact. ${facture.numéroFacture} éch. ${formatDate(facture.dateÉchéance)}. Régulariser : ${lienPaiementMobileMoney}`;
  const messageMobile = msgBrut.length > 160 ? msgBrut.slice(0, 157) + "..." : msgBrut;

  // Message email
  const messageEmail = générerMessageEmail(
    facture,
    statutRelance,
    montantRestantXOF,
    lienPaiementMobileMoney
  );

  // OD de lettrage
  const odLettrageComptable = générerOdLettrage(
    facture.montantPayéXOF,
    montantRestantXOF,
    facture.clientNom
  );

  // Priorité
  const priorité: 1 | 2 | 3 =
    statutRelance === "CONTENTIEUX"
      ? 1
      : statutRelance === "MISE_EN_DEMEURE"
        ? 2
        : 3;

  return {
    facture,
    joursDeRetard,
    montantRestantXOF,
    statutRelance,
    canauxRecommandés,
    messageMobile,
    messageEmail,
    lienPaiementMobileMoney,
    odLettrageComptable,
    priorité,
  };
}

/**
 * Analyse un portefeuille de factures impayées et retourne le cockpit complet.
 */
export function analyserPortefeuilleFactures(
  factures: FactureImpayée[]
): RésultatCockpitRecouvrement {
  if (factures.length === 0) {
    return {
      scénarios: [],
      totalImpayéXOF: 0,
      totalEnRetardXOF: 0,
      dsoMoyen: 0,
      tauxRecouvrement: 0,
      alertesTrésorerie: [],
    };
  }

  const scénarios = factures.map(générerScénarioRelance);

  const totalImpayéXOF = scénarios.reduce(
    (sum, s) => sum + s.montantRestantXOF,
    0
  );
  const totalEnRetardXOF = scénarios
    .filter((s) => s.joursDeRetard > 0)
    .reduce((sum, s) => sum + s.montantRestantXOF, 0);

  const dsoMoyen =
    scénarios.length > 0
      ? scénarios.reduce((sum, s) => sum + s.joursDeRetard, 0) /
        scénarios.length
      : 0;

  const totalTTC = factures.reduce((sum, f) => sum + f.montantTTCXOF, 0);
  const totalPayé = factures.reduce((sum, f) => sum + f.montantPayéXOF, 0);
  const tauxRecouvrement =
    totalTTC > 0
      ? Math.round((totalPayé / totalTTC) * 100 * 10) / 10
      : 0;

  // Alertes trésorerie
  const alertesTrésorerie: string[] = [];
  if (totalEnRetardXOF > 10_000_000) {
    alertesTrésorerie.push(
      `🚨 ALERTE CRITIQUE : ${formatXOF(totalEnRetardXOF)} FCFA en retard — risque de trésorerie immédiat`
    );
  }
  if (dsoMoyen > 60) {
    alertesTrésorerie.push(
      `⚠️ DSO moyen élevé (${Math.round(dsoMoyen)} jours) — délai de recouvrement supérieur à 60 jours`
    );
  }
  const nbContentieux = scénarios.filter(
    (s) => s.statutRelance === "CONTENTIEUX"
  ).length;
  if (nbContentieux > 2) {
    alertesTrésorerie.push(
      `⚠️ ${nbContentieux} factures en contentieux — envisager un recouvrement judiciaire groupé`
    );
  }

  return {
    scénarios,
    totalImpayéXOF,
    totalEnRetardXOF,
    dsoMoyen,
    tauxRecouvrement,
    alertesTrésorerie,
  };
}
