/**
 * Moteur Smart Ingestion & WhatsApp OCR Pipeline
 * Traitement automatisé des pièces justificatives (factures, reçus, Mobile Money)
 * Ventilation SYSCOHADA et conformité fiscale UEMOA / CEMAC.
 */

export interface PieceJustificativeBrute {
  id: string;
  source: "WHATSAPP" | "EMAIL" | "SCAN_PORTAIL" | "UPLOAD_MANUEL";
  nomFichier: string;
  tailleKo: number;
  dateReception: string;
  expediteurTelephone?: string;
  texteOcrDetecte?: string;
}

export type TypePiece =
  | "FACTURE_ACHAT"
  | "TICKET_CAISSE"
  | "RECU_MOBILE_MONEY"
  | "NOTE_FRAIS"
  | "QUITTANCE_LOYER"
  | "AVOIR_FOURNISSEUR";

export interface LigneEcritureSyscohada {
  compte: string;
  libelleCompte: string;
  debit: number;
  credit: number;
}

export interface AnalysePieceResultat {
  id: string;
  source: string;
  typePiece: TypePiece;
  fournisseur: string;
  nifRccmDetecte?: string;
  numeroPiece: string;
  datePiece: string;
  montantTTC: number;
  montantHT: number;
  montantTVA: number;
  tauxTVA: number; // ex: 0.18
  tvaDeductible: boolean;
  motifNonDeductibilite?: string;
  retenueSourceBRS: number;
  montantNetAPayer: number;
  modeReglementEstime: "MOBILE_MONEY" | "BANQUE" | "ESPECES" | "A_TERME";
  compteChargeSuggere: string;
  libelleCharge: string;
  compteTiersSuggere: string;
  ecritureProposee: LigneEcritureSyscohada[];
  scoreConfianceOcr: number; // 0 - 100
  statutConformite: "CONFORME" | "A_VERIFIER" | "ANOMALIE_FISCALE";
  alertesFiscales: string[];
}

export interface IngestionBatchResume {
  totalPieces: number;
  totalMontantTTC: number;
  totalTvaRecuperable: number;
  piecesConformes: number;
  piecesAVerifier: number;
  piecesAnomalie: number;
  tauxAutomatisationPourcent: number;
}

/**
 * Analyse heuristique et comptable d'un texte extrait par OCR
 */
export function analyserPieceJustificative(
  piece: PieceJustificativeBrute
): AnalysePieceResultat {
  const texte = (piece.texteOcrDetecte || piece.nomFichier).toLowerCase();

  let typePiece: TypePiece = "FACTURE_ACHAT";
  let fournisseur = "FOURNISSEUR DIVERS";
  let nifRccm = "";
  let compteCharge = "605100";
  let libelleCharge = "Achats de fournitures";
  let tvaDeductible = true;
  let motifNonDeductibilite: string | undefined;
  let modeReglement: "MOBILE_MONEY" | "BANQUE" | "ESPECES" | "A_TERME" = "A_TERME";
  let scoreConfiance = 85;
  const alertes: string[] = [];

  // Détection Fournisseurs connus & Nature de charge
  if (texte.includes("totalenergies") || texte.includes("total energies") || texte.includes("station total") || texte.includes("shell") || texte.includes("ola energy") || texte.includes("carburant") || texte.includes("essence")) {
    fournisseur = "TOTALENERGIES MARKETING";
    compteCharge = "606100";
    libelleCharge = "Fournitures et carburants non stockables";
    tvaDeductible = false; // Règle UEMOA: TVA sur carburant véhicules de transport non déductible
    motifNonDeductibilite = "TVA sur carburants de véhicules non déductible (Directive TVA UEMOA)";
    scoreConfiance = 94;
    modeReglement = "ESPECES";
  } else if (texte.includes("orange") || texte.includes("sonatel") || texte.includes("mtn") || texte.includes("moov") || texte.includes("telecom")) {
    fournisseur = "SONATEL / ORANGE SERVICES";
    compteCharge = "624100";
    libelleCharge = "Frais de télécommunications et internet";
    scoreConfiance = 96;
    modeReglement = "MOBILE_MONEY";
  } else if (texte.includes("senelec") || texte.includes("cie") || texte.includes("sodeci") || texte.includes("electricite") || texte.includes("eau")) {
    fournisseur = "SENELEC / COMPAGNIE ELECTRIQUE";
    compteCharge = "605100";
    libelleCharge = "Électricité et fournitures énergétiques";
    scoreConfiance = 98;
    modeReglement = "BANQUE";
  } else if (texte.includes("wave") || texte.includes("transfert") || texte.includes("retrait")) {
    fournisseur = "WAVE DIGITAL FINANCE";
    typePiece = "RECU_MOBILE_MONEY";
    compteCharge = "631800";
    libelleCharge = "Frais sur transferts Mobile Money";
    scoreConfiance = 95;
    modeReglement = "MOBILE_MONEY";
  } else if (texte.includes("restaurant") || texte.includes("hotel") || texte.includes("dejeuner") || texte.includes("diner")) {
    fournisseur = "RESTAURANT LE GOURMET";
    typePiece = "NOTE_FRAIS";
    compteCharge = "628100";
    libelleCharge = "Frais de réception et représentations";
    scoreConfiance = 88;
    modeReglement = "ESPECES";
  } else {
    // Fournisseur générique
    scoreConfiance = 78;
    alertes.push("Fournisseur non répertorié dans l'annuaire habituel : validation requise.");
  }

  // Détection NIF / RCCM
  const matchNif = texte.match(/nif[:\s]*([0-9a-z]{5,20})/i) || texte.match(/rccm[:\s]*([0-9a-z\/-]{5,25})/i);
  if (matchNif) {
    nifRccm = matchNif[1].toUpperCase();
  } else {
    alertes.push("NIF / RCCM absent de la pièce : risque fiscal de rejet de charge.");
  }

  // Extraction ou estimation des montants
  let montantTTC = 59000;
  const matchMontant = texte.match(/(\d+[\s.]?\d{3})\s*(fcfa|cfa|f\b|xof)/i) || texte.match(/total[:\s]*(\d+[\s.]?\d{2,})/i);
  if (matchMontant) {
    const rawNum = matchMontant[1].replace(/[\s.]/g, "");
    const parsed = parseInt(rawNum, 10);
    if (!isNaN(parsed) && parsed > 0) montantTTC = parsed;
  }

  const tauxTVA = 0.18;
  let montantHT = 0;
  let montantTVA = 0;

  if (tvaDeductible) {
    montantHT = Math.round(montantTTC / (1 + tauxTVA));
    montantTVA = montantTTC - montantHT;
  } else {
    // Si la TVA n'est pas déductible, le montant TTC passe en charge
    montantHT = montantTTC;
    montantTVA = 0;
  }

  const retenueSourceBRS = 0;
  const montantNetAPayer = montantTTC - retenueSourceBRS;

  // Numéro de pièce
  const numeroPiece = "FAC-" + (piece.id.slice(-6).toUpperCase());
  const datePiece = piece.dateReception ? piece.dateReception.slice(0, 10) : new Date().toISOString().slice(0, 10);

  // Construction de l'écriture SYSCOHADA
  const ecriture: LigneEcritureSyscohada[] = [];
  const compteTiers = modeReglement === "MOBILE_MONEY" ? "582100" : modeReglement === "ESPECES" ? "571100" : modeReglement === "BANQUE" ? "521100" : "401100";

  ecriture.push({
    compte: compteCharge,
    libelleCompte: libelleCharge,
    debit: montantHT,
    credit: 0,
  });

  if (tvaDeductible && montantTVA > 0) {
    ecriture.push({
      compte: "445200",
      libelleCompte: "TVA récupérable sur achats",
      debit: montantTVA,
      credit: 0,
    });
  }

  ecriture.push({
    compte: compteTiers,
    libelleCompte: modeReglement === "A_TERME" ? `Fournisseur ${fournisseur}` : `Trésorerie (${modeReglement})`,
    debit: 0,
    credit: montantTTC,
  });

  // Statut de conformité
  let statutConformite: "CONFORME" | "A_VERIFIER" | "ANOMALIE_FISCALE" = "CONFORME";
  if (alertes.length > 0) {
    statutConformite = alertes.some((a) => a.includes("rejet")) ? "ANOMALIE_FISCALE" : "A_VERIFIER";
  }

  return {
    id: piece.id,
    source: piece.source,
    typePiece,
    fournisseur,
    nifRccmDetecte: nifRccm || undefined,
    numeroPiece,
    datePiece,
    montantTTC,
    montantHT,
    montantTVA,
    tauxTVA,
    tvaDeductible,
    motifNonDeductibilite,
    retenueSourceBRS,
    montantNetAPayer,
    modeReglementEstime: modeReglement,
    compteChargeSuggere: compteCharge,
    libelleCharge,
    compteTiersSuggere: compteTiers,
    ecritureProposee: ecriture,
    scoreConfianceOcr: scoreConfiance,
    statutConformite,
    alertesFiscales: alertes,
  };
}

/**
 * Calcul du résumé d'un lot de pièces ingérées
 */
export function calculerSyntheseBatch(analyses: AnalysePieceResultat[]): IngestionBatchResume {
  const totalPieces = analyses.length;
  const totalMontantTTC = analyses.reduce((s, p) => s + p.montantTTC, 0);
  const totalTvaRecuperable = analyses.filter((p) => p.tvaDeductible).reduce((s, p) => s + p.montantTVA, 0);
  const piecesConformes = analyses.filter((p) => p.statutConformite === "CONFORME").length;
  const piecesAVerifier = analyses.filter((p) => p.statutConformite === "A_VERIFIER").length;
  const piecesAnomalie = analyses.filter((p) => p.statutConformite === "ANOMALIE_FISCALE").length;
  const tauxAutomatisationPourcent = totalPieces > 0 ? Math.round((piecesConformes / totalPieces) * 100) : 0;

  return {
    totalPieces,
    totalMontantTTC,
    totalTvaRecuperable,
    piecesConformes,
    piecesAVerifier,
    piecesAnomalie,
    tauxAutomatisationPourcent,
  };
}
