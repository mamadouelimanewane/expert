// Module e-Facture UEMOA — Conformité Facturation Électronique
// 0 dépendances externes

export type SystèmeFiscalEfacture =
  | "MECeF_BENIN"
  | "MECeF_NIGER"
  | "SFE_SENEGAL"
  | "FNE_CI"
  | "ETAX_CAMEROUN";

export interface DonnéesFacture {
  système: SystèmeFiscalEfacture;
  numéroFacture: string;
  dateFacture: string; // ISO 8601
  vendeurNIF: string;
  acheteurNIF?: string;
  montantHTXOF: number;
  tauxTVAPourcent: number; // 0, 10, ou 18
  montantTVAXOF: number;
  montantTTCXOF: number;
  codeQR?: string;
  nimMarchand?: string; // NIM DGI
  référenceMECeF?: string;
}

export interface LigneFacture {
  désignation: string;
  quantité: number;
  prixUnitaireHTXOF: number;
  tauxTVAPourcent: number;
  montantHTXOF: number;
  montantTVAXOF: number;
  montantTTCXOF: number;
}

export interface ÉcritureComptable {
  compte: string;
  libellé: string;
  débitXOF: number;
  créditXOF: number;
}

export interface RésultatConformitéEfacture {
  facture: DonnéesFacture;
  conforme: boolean;
  scoreConformité: number; // 0–100
  erreurs: string[];
  avertissements: string[];
  écrituressComptablesSYSCOHADA: ÉcritureComptable[];
  mentionsObligatoires: { mention: string; présente: boolean }[];
}

function arrondir(n: number): number {
  return Math.round(n);
}

function nifValide(nif: string): boolean {
  if (!nif) return false;
  const cleaned = nif.replace(/\s/g, "");
  return /^\d{8,15}$/.test(cleaned);
}

function dateValide(dateStr: string): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime());
}

export function vérifierConformitéFacture(
  facture: DonnéesFacture
): RésultatConformitéEfacture {
  const erreurs: string[] = [];
  const avertissements: string[] = [];

  // ---- Vérifications structurelles ----

  // NIF vendeur
  if (!nifValide(facture.vendeurNIF)) {
    erreurs.push(
      "NIF vendeur invalide : doit contenir entre 8 et 15 chiffres."
    );
  }

  // Numéro de facture
  if (!facture.numéroFacture || facture.numéroFacture.trim() === "") {
    erreurs.push("Le numéro de facture est obligatoire et ne peut être vide.");
  }

  // Date
  if (!dateValide(facture.dateFacture)) {
    erreurs.push(
      "La date de facture est invalide. Format attendu : ISO 8601 (ex. 2024-01-15)."
    );
  }

  // Taux TVA autorisé
  if (![0, 10, 18].includes(facture.tauxTVAPourcent)) {
    erreurs.push(
      `Taux TVA non standard : ${facture.tauxTVAPourcent}%. Valeurs autorisées : 0%, 10%, 18%.`
    );
  }

  // Cohérence TVA
  const tvaCaculée = arrondir(
    (facture.montantHTXOF * facture.tauxTVAPourcent) / 100
  );
  if (Math.abs(facture.montantTVAXOF - tvaCaculée) > 1) {
    erreurs.push(
      `Incohérence TVA : montant TVA déclaré ${facture.montantTVAXOF} XOF ≠ calculé ${tvaCaculée} XOF (HT ${facture.montantHTXOF} × ${facture.tauxTVAPourcent}%).`
    );
  }

  // Cohérence TTC
  const ttcCalculé = facture.montantHTXOF + facture.montantTVAXOF;
  if (Math.abs(facture.montantTTCXOF - ttcCalculé) > 1) {
    erreurs.push(
      `Incohérence TTC : montant TTC déclaré ${facture.montantTTCXOF} XOF ≠ HT + TVA = ${ttcCalculé} XOF.`
    );
  }

  // NIM obligatoire pour MECeF
  if (
    (facture.système === "MECeF_BENIN" || facture.système === "MECeF_NIGER") &&
    (!facture.nimMarchand || facture.nimMarchand.trim() === "")
  ) {
    avertissements.push(
      `Le NIM marchand (DGI) est obligatoire pour le système ${facture.système}.`
    );
  }

  // ---- Mentions obligatoires ----
  const mentionsObligatoires: { mention: string; présente: boolean }[] = [
    {
      mention: "NIF vendeur",
      présente: nifValide(facture.vendeurNIF),
    },
    {
      mention: "Numéro de facture",
      présente: !!(facture.numéroFacture && facture.numéroFacture.trim() !== ""),
    },
    {
      mention: "Date de facture",
      présente: dateValide(facture.dateFacture),
    },
    {
      mention: "Montant HT",
      présente: typeof facture.montantHTXOF === "number" && facture.montantHTXOF >= 0,
    },
    {
      mention: "Montant TVA",
      présente:
        typeof facture.montantTVAXOF === "number" && facture.montantTVAXOF >= 0,
    },
    {
      mention: "Montant TTC",
      présente:
        typeof facture.montantTTCXOF === "number" && facture.montantTTCXOF >= 0,
    },
    {
      mention: "Mention TVA applicable",
      présente:
        facture.tauxTVAPourcent > 0
          ? typeof facture.tauxTVAPourcent === "number"
          : true, // exonéré : mention "exonéré TVA" supposée présente si taux 0
    },
    {
      mention: "Système fiscal identifié",
      présente: !!(facture.système && facture.système.trim() !== ""),
    },
  ];

  const présentes = mentionsObligatoires.filter((m) => m.présente).length;
  const scoreConformité = Math.round(
    (présentes / mentionsObligatoires.length) * 100
  );

  // ---- Écritures SYSCOHADA ----
  const écrituressComptablesSYSCOHADA: ÉcritureComptable[] = [
    {
      compte: "411",
      libellé: "Clients — Créance TTC",
      débitXOF: facture.montantTTCXOF,
      créditXOF: 0,
    },
    {
      compte: "701",
      libellé: "Ventes de marchandises / services — HT",
      débitXOF: 0,
      créditXOF: facture.montantHTXOF,
    },
    {
      compte: "443",
      libellé: "État — TVA facturée",
      débitXOF: 0,
      créditXOF: facture.montantTVAXOF,
    },
  ];

  const conforme = scoreConformité >= 80 && erreurs.length === 0;

  return {
    facture,
    conforme,
    scoreConformité,
    erreurs,
    avertissements,
    écrituressComptablesSYSCOHADA,
    mentionsObligatoires,
  };
}

export function calculerLignesFacture(lignes: LigneFacture[]): {
  totalHTXOF: number;
  totalTVAXOF: number;
  totalTTCXOF: number;
} {
  let totalHTXOF = 0;
  let totalTVAXOF = 0;
  let totalTTCXOF = 0;

  for (const ligne of lignes) {
    totalHTXOF += ligne.montantHTXOF;
    totalTVAXOF += ligne.montantTVAXOF;
    totalTTCXOF += ligne.montantTTCXOF;
  }

  return {
    totalHTXOF: arrondir(totalHTXOF),
    totalTVAXOF: arrondir(totalTVAXOF),
    totalTTCXOF: arrondir(totalTTCXOF),
  };
}
