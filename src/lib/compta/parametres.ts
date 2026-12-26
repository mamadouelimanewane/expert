// Paramètres comptables d'un dossier. Les valeurs par défaut sont des règles validées provisoirement :
// chaque dossier peut les remplacer sans modification du code.
export const VALIDATION_REGLES = {
  statut: "PROVISOIRE" as const,
  le: "2026-12-25",
  note: "Règles par défaut validées provisoirement le 25/12/2026, à confirmer par un praticien sur des dossiers pilotes.",
};

export const COMPTES_PAR_DEFAUT = {
  achats: "601100", depenseCaisse: "605100", ventes: "701100", honoraires: "706100",
  tvaDeductible: "445200", tvaDeductibleImmo: "445100", tvaCollectee: "443100",
  banque: "521100", caisse: "571100", virementsInternes: "585100",
  fournisseurs: "401100", clients: "411100", personnel: "422100",
  salaires: "661100", chargesSociales: "664100", organismesSociaux: "431100", impotsSalaires: "447200",
  dotations: "681300", attente: "471000",
  chargesAvance: "476000", produitsAvance: "477000", fournisseursFNP: "408100", clientsFAE: "418100", chargesAPayer: "428600",
  impotSocietes: "891100", impotMinimum: "895000", etatImpotBenefices: "441100",
  provisionPerteChange: "194000", dotationProvisionsFinancieres: "697100",
  retenuesSource: "447100", tvaRetenueClients: "449100",
  clientsDouteux: "416100", depreciationClients: "491100", dotationDepreciationClients: "659400",
  emprunts: "162100", interetsEmprunts: "671100", dettesLocationAcquisition: "172000", interetsLocationAcquisition: "672000", interetsCourus: "166100", assurancesEmprunts: "625100",
  subventionsInvestissement: "141000", reprisesSubventions: "799000", provisionsRetraite: "196000", dotationsProvisionsExploitation: "691100",
  membresGIE: "463100", amortDerogatoires: "151000", dotationsReglementees: "851000", reprisesReglementees: "861000", tvaAutoliquidee: "443500",
  effetsARecevoir: "412100", effetsAPayer: "402100", escomptesAccordes: "673000", escomptesObtenus: "773000", fraisEscompte: "675000", pertesChange: "676000", gainsChange: "776000",
  vncCessions: "812000", produitsCessions: "822000", creancesCessions: "485000",
  reserveLegale: "111000", autresReserves: "118000", reportCrediteur: "121000", reportDebiteur: "129000", dividendes: "465000",
};
export type CleCompte = keyof typeof COMPTES_PAR_DEFAUT;
export type ComptesDossier = typeof COMPTES_PAR_DEFAUT;

export const LIBELLES_COMPTES: Record<CleCompte, string> = {
  achats: "Achats (défaut)", depenseCaisse: "Dépenses de caisse", ventes: "Ventes (défaut)", honoraires: "Honoraires du cabinet",
  tvaDeductible: "TVA déductible biens et services", tvaDeductibleImmo: "TVA déductible immobilisations", tvaCollectee: "TVA collectée",
  banque: "Banque", caisse: "Caisse", virementsInternes: "Virements internes",
  fournisseurs: "Fournisseurs", clients: "Clients", personnel: "Personnel, rémunérations dues",
  salaires: "Salaires bruts", chargesSociales: "Charges sociales patronales", organismesSociaux: "Organismes sociaux", impotsSalaires: "Retenues fiscales sur salaires",
  dotations: "Dotations aux amortissements", attente: "Compte d'attente",
  chargesAvance: "Charges constatées d'avance", produitsAvance: "Produits constatés d'avance", fournisseursFNP: "Fournisseurs, factures non parvenues", clientsFAE: "Clients, factures à établir", chargesAPayer: "Charges à payer (personnel)",
  impotSocietes: "Impôt sur les bénéfices", impotMinimum: "Impôt minimum forfaitaire", etatImpotBenefices: "État, impôt sur les bénéfices",
  provisionPerteChange: "Provisions pour pertes de change", dotationProvisionsFinancieres: "Dotations aux provisions financières",
  clientsDouteux: "Clients douteux ou litigieux", depreciationClients: "Dépréciation des comptes clients", dotationDepreciationClients: "Dotations aux dépréciations des créances",
  emprunts: "Emprunts auprès des établissements de crédit", interetsEmprunts: "Intérêts des emprunts", dettesLocationAcquisition: "Dettes de location-acquisition", interetsLocationAcquisition: "Intérêts de location-acquisition", interetsCourus: "Intérêts courus", assurancesEmprunts: "Assurances sur emprunts",
  subventionsInvestissement: "Subventions d'investissement", reprisesSubventions: "Reprises de subventions d'investissement", provisionsRetraite: "Provisions pour indemnités de fin de carrière", dotationsProvisionsExploitation: "Dotations aux provisions d'exploitation",
  membresGIE: "Membres, opérations faites en commun et en GIE", amortDerogatoires: "Amortissements dérogatoires", dotationsReglementees: "Dotations aux provisions réglementées", reprisesReglementees: "Reprises de provisions réglementées", tvaAutoliquidee: "TVA autoliquidée (fournisseurs non résidents)",
  effetsARecevoir: "Clients, effets à recevoir", effetsAPayer: "Fournisseurs, effets à payer", escomptesAccordes: "Escomptes accordés", escomptesObtenus: "Escomptes obtenus", fraisEscompte: "Escompte des effets de commerce", pertesChange: "Pertes de change", gainsChange: "Gains de change",
  vncCessions: "Valeur comptable des cessions d'immobilisations", produitsCessions: "Produits des cessions d'immobilisations", creancesCessions: "Créances sur cessions d'immobilisations",
  retenuesSource: "Retenues à la source opérées (à reverser)", tvaRetenueClients: "TVA retenue par les clients (à imputer)",
  reserveLegale: "Réserve légale", autresReserves: "Autres réserves", reportCrediteur: "Report à nouveau créditeur", reportDebiteur: "Report à nouveau débiteur", dividendes: "Associés, dividendes à payer",
};

/** Fiscalité du dossier : prorata de déduction, régime de la TVA, taux des retenues (valeurs provisoires, à confirmer). */
export const FISCALITE_PAR_DEFAUT = { prorata: 100, regimeTVA: "DEBITS" as "DEBITS" | "ENCAISSEMENTS", tauxRetenues: { BRS: 5, LOYER: 5, NON_RESIDENT: 20 } as Record<string, number> };
export type Fiscalite = typeof FISCALITE_PAR_DEFAUT;
export const LIBELLES_RETENUES: Record<string, string> = { BRS: "BRS (prestations de services)", LOYER: "Retenue sur loyers", NON_RESIDENT: "Prestataire non résident" };

/** seuilSignification / seuilInsignifiant : 0 tant que l'expert ne les a pas fixés (montants en devise du dossier). */
export const SEUILS_PAR_DEFAUT = { joursTiersAnciens: 180, tvaMin: 0.5, tvaMax: 1.2, seuilSignification: 0, seuilInsignifiant: 0 };
export type Seuils = typeof SEUILS_PAR_DEFAUT;

export const TVA_PAR_PAYS: Record<string, number> = { SN: 18, CI: 18, BJ: 18, BF: 18, ML: 18, TG: 18, GN: 18, NE: 19, CM: 19.25, GA: 18, CG: 18, TD: 18 };

/** Fusionne les paramètres enregistrés avec les valeurs par défaut ; ignore les comptes mal formés. */
export type Structure = "SOCIETE" | "EBNL" | "GIE";
/** Nature de l'entité : choix explicite du dossier, sinon déduite de la forme juridique. */
export function structureDe(choix: string | null | undefined, formeJuridique: string | null | undefined): Structure {
  if (choix === "SOCIETE" || choix === "EBNL" || choix === "GIE") return choix;
  const f = (formeJuridique ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  if (/^(ASSOCIATION|ONG|FONDATION|EBNL|CONGREGATION|SYNDICAT)/.test(f)) return "EBNL";
  if (f === "GIE") return "GIE";
  return "SOCIETE";
}

export function parametresEffectifs(p: { comptes?: unknown; tauxTVA?: number | null; seuils?: unknown; planStrict?: boolean; fiscalite?: unknown; structure?: string | null } | null, pays?: string | null, formeJuridique?: string | null) {
  const saisis = (p?.comptes && typeof p.comptes === "object" ? p.comptes : {}) as Record<string, unknown>;
  const comptes = { ...COMPTES_PAR_DEFAUT };
  for (const k of Object.keys(COMPTES_PAR_DEFAUT) as CleCompte[]) if (typeof saisis[k] === "string" && /^[1-9]\d{1,11}$/.test(saisis[k] as string)) comptes[k] = saisis[k] as string;
  const s = (p?.seuils && typeof p.seuils === "object" ? p.seuils : {}) as Partial<Seuils>;
  return {
    structure: structureDe(p?.structure, formeJuridique),
    structureChoisie: (p?.structure ?? null) as string | null,
    comptes,
    tauxTVA: p?.tauxTVA ?? TVA_PAR_PAYS[(pays ?? "").toUpperCase()] ?? 18,
    seuils: { ...SEUILS_PAR_DEFAUT, ...Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === "number" && v > 0)) } as Seuils,
    planStrict: !!p?.planStrict,
    fiscalite: (() => {
      const f = (p?.fiscalite && typeof p.fiscalite === "object" ? p.fiscalite : {}) as Partial<Fiscalite>;
      const prorata = typeof f.prorata === "number" && f.prorata >= 0 && f.prorata <= 100 ? f.prorata : 100;
      return { prorata, regimeTVA: f.regimeTVA === "ENCAISSEMENTS" ? "ENCAISSEMENTS" : "DEBITS", tauxRetenues: { ...FISCALITE_PAR_DEFAUT.tauxRetenues, ...(f.tauxRetenues ?? {}) } } as Fiscalite;
    })(),
  };
}
export type ParametresEffectifs = ReturnType<typeof parametresEffectifs>;
