// Module Moteur de Paie Multi-Pays OHADA
// 0 dépendances externes

export type PaysMembre =
  | "SENEGAL"
  | "COTE_IVOIRE"
  | "BURKINA_FASO"
  | "CAMEROUN"
  | "TOGO"
  | "MALI";

export interface InputBulletinPaie {
  pays: PaysMembre;
  salaireBrutXOF: number;
  nombreEnfantsACharge: number;
  statutMatrimonial: "CELIBATAIRE" | "MARIE" | "VEUF";
  anciennetéAnnées: number;
  primesMontantXOF: number;
  heuresSupplémentaires: number;
  tauxHoraire: number;
}

export interface BulletinPaie {
  pays: PaysMembre;
  salaireBrut: number;
  primes: number;
  heuresSuppBrut: number;
  salaireBrutTotal: number;
  // Cotisations patronales
  cotisationsPatronalesTotal: number;
  détailCotisationsPatronales: {
    libellé: string;
    taux: number;
    montant: number;
  }[];
  // Cotisations salariales
  cotisationsSalarialesTotal: number;
  détailCotisationsSalariales: {
    libellé: string;
    taux: number;
    montant: number;
  }[];
  // Impôt
  impôtRevenu: number;
  // Net
  salaireNetXOF: number;
  coûtPatronalTotalXOF: number;
  // OD de paie SYSCOHADA
  odPaie: OdPaie[];
}

export interface OdPaie {
  compte: string;
  libellé: string;
  débitXOF: number;
  créditXOF: number;
}

function arrondir(n: number): number {
  return Math.round(n);
}

// ===================== BARÈMES PAR PAYS =====================

function calculerSénégal(
  brutTotal: number,
  statutMatrimonial: InputBulletinPaie["statutMatrimonial"],
  nombreEnfants: number
): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const plafondIPRES = 1_800_000;
  const baseIPRES = Math.min(brutTotal, plafondIPRES);

  const patronales = [
    {
      libellé: "IPRES Général (patronal)",
      taux: 8.4,
      montant: arrondir((baseIPRES * 8.4) / 100),
    },
    {
      libellé: "CSS (patronal)",
      taux: 7,
      montant: arrondir((brutTotal * 7) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "IPRES Général (salarial)",
      taux: 5.6,
      montant: arrondir((baseIPRES * 5.6) / 100),
    },
  ];

  // IRPP Sénégal — barème par tranches annuelles avec quotient familial
  const brutAnnuel = brutTotal * 12;
  let parts = 1;
  if (statutMatrimonial === "MARIE") parts = 2;
  else if (statutMatrimonial === "VEUF") parts = 1;
  parts += nombreEnfants * 0.5;

  const revenuParPart = brutAnnuel / parts;

  let impotAnnuelParPart = 0;
  if (revenuParPart <= 630_000) {
    impotAnnuelParPart = 0;
  } else if (revenuParPart <= 1_500_000) {
    impotAnnuelParPart = (revenuParPart - 630_000) * 0.2;
  } else if (revenuParPart <= 4_000_000) {
    impotAnnuelParPart =
      (1_500_000 - 630_000) * 0.2 + (revenuParPart - 1_500_000) * 0.3;
  } else {
    impotAnnuelParPart =
      (1_500_000 - 630_000) * 0.2 +
      (4_000_000 - 1_500_000) * 0.3 +
      (revenuParPart - 4_000_000) * 0.4;
  }

  const impotAnnuel = impotAnnuelParPart * parts;
  const impot = arrondir(impotAnnuel / 12);

  return { patronales, salariales, impot };
}

function calculerCôteIvoire(brutTotal: number): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const patronales = [
    {
      libellé: "CNPS Retraite (patronal)",
      taux: 4.8,
      montant: arrondir((brutTotal * 4.8) / 100),
    },
    {
      libellé: "CNPS Prévoyance (patronal)",
      taux: 3.2,
      montant: arrondir((brutTotal * 3.2) / 100),
    },
    {
      libellé: "FDFP (patronal)",
      taux: 1.2,
      montant: arrondir((brutTotal * 1.2) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "CNPS Retraite (salarial)",
      taux: 3.2,
      montant: arrondir((brutTotal * 3.2) / 100),
    },
  ];

  // ITS — barème mensuel
  let impot = 0;
  if (brutTotal <= 75_000) {
    impot = 0;
  } else if (brutTotal <= 240_000) {
    impot = arrondir((brutTotal - 75_000) * 0.05);
  } else {
    impot = arrondir(
      (240_000 - 75_000) * 0.05 + (brutTotal - 240_000) * 0.2
    );
  }

  return { patronales, salariales, impot };
}

function calculerBurkinaFaso(brutTotal: number): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const patronales = [
    {
      libellé: "CNSS (patronal)",
      taux: 16,
      montant: arrondir((brutTotal * 16) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "CNSS (salarial)",
      taux: 5.5,
      montant: arrondir((brutTotal * 5.5) / 100),
    },
  ];

  // IUT — tranches mensuelles
  let impot = 0;
  if (brutTotal <= 50_000) {
    impot = 0;
  } else if (brutTotal <= 100_000) {
    impot = arrondir((brutTotal - 50_000) * 0.12);
  } else {
    impot = arrondir(
      (100_000 - 50_000) * 0.12 + (brutTotal - 100_000) * 0.25
    );
  }

  return { patronales, salariales, impot };
}

function calculerCameroun(brutTotal: number): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const patronales = [
    {
      libellé: "CNPS (patronal)",
      taux: 11.2,
      montant: arrondir((brutTotal * 11.2) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "CNPS (salarial)",
      taux: 2.8,
      montant: arrondir((brutTotal * 2.8) / 100),
    },
  ];

  // IRPP simplifié : 10% sur brut > 62 000
  const impot =
    brutTotal > 62_000
      ? arrondir((brutTotal - 62_000) * 0.1)
      : 0;

  return { patronales, salariales, impot };
}

function calculerTogo(brutTotal: number): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const patronales = [
    {
      libellé: "CNSS (patronal)",
      taux: 17.5,
      montant: arrondir((brutTotal * 17.5) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "CNSS (salarial)",
      taux: 4,
      montant: arrondir((brutTotal * 4) / 100),
    },
  ];

  // IMF : 7% sur salaire brut
  const impot = arrondir((brutTotal * 7) / 100);

  return { patronales, salariales, impot };
}

function calculerMali(brutTotal: number): {
  patronales: { libellé: string; taux: number; montant: number }[];
  salariales: { libellé: string; taux: number; montant: number }[];
  impot: number;
} {
  const patronales = [
    {
      libellé: "INPS (patronal)",
      taux: 13.3,
      montant: arrondir((brutTotal * 13.3) / 100),
    },
  ];

  const salariales = [
    {
      libellé: "INPS (salarial)",
      taux: 3.3,
      montant: arrondir((brutTotal * 3.3) / 100),
    },
  ];

  // ITS Mali — tranches mensuelles
  const impot =
    brutTotal <= 45_000 ? 0 : arrondir((brutTotal - 45_000) * 0.1);

  return { patronales, salariales, impot };
}

// ===================== MOTEUR PRINCIPAL =====================

export function calculerBulletinPaie(input: InputBulletinPaie): BulletinPaie {
  const {
    pays,
    salaireBrutXOF,
    nombreEnfantsACharge,
    statutMatrimonial,
    primesMontantXOF,
    heuresSupplémentaires,
    tauxHoraire,
  } = input;

  // Heures supplémentaires
  const heuresSuppBrut = arrondir(heuresSupplémentaires * tauxHoraire * 1.25);
  const salaireBrutTotal =
    salaireBrutXOF + primesMontantXOF + heuresSuppBrut;

  // Calcul par pays
  let patronales: { libellé: string; taux: number; montant: number }[] = [];
  let salariales: { libellé: string; taux: number; montant: number }[] = [];
  let impôtRevenu = 0;

  switch (pays) {
    case "SENEGAL": {
      const r = calculerSénégal(
        salaireBrutTotal,
        statutMatrimonial,
        nombreEnfantsACharge
      );
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
    case "COTE_IVOIRE": {
      const r = calculerCôteIvoire(salaireBrutTotal);
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
    case "BURKINA_FASO": {
      const r = calculerBurkinaFaso(salaireBrutTotal);
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
    case "CAMEROUN": {
      const r = calculerCameroun(salaireBrutTotal);
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
    case "TOGO": {
      const r = calculerTogo(salaireBrutTotal);
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
    case "MALI": {
      const r = calculerMali(salaireBrutTotal);
      patronales = r.patronales;
      salariales = r.salariales;
      impôtRevenu = r.impot;
      break;
    }
  }

  const cotisationsPatronalesTotal = patronales.reduce(
    (s, c) => s + c.montant,
    0
  );
  const cotisationsSalarialesTotal = salariales.reduce(
    (s, c) => s + c.montant,
    0
  );

  const salaireNetXOF = Math.max(
    0,
    salaireBrutTotal - cotisationsSalarialesTotal - impôtRevenu
  );
  const coûtPatronalTotalXOF = salaireBrutTotal + cotisationsPatronalesTotal;

  // OD de paie SYSCOHADA
  const odPaie: OdPaie[] = [
    {
      compte: "661",
      libellé: "Rémunérations du personnel",
      débitXOF: salaireBrutTotal,
      créditXOF: 0,
    },
    {
      compte: "422",
      libellé: "Personnel — rémunérations dues",
      débitXOF: 0,
      créditXOF: salaireNetXOF,
    },
    {
      compte: "431",
      libellé: "CNSS/IPRES — cotisations sociales",
      débitXOF: 0,
      créditXOF: cotisationsSalarialesTotal + cotisationsPatronalesTotal,
    },
    {
      compte: "447",
      libellé: "État — Impôts sur salaires",
      débitXOF: 0,
      créditXOF: impôtRevenu,
    },
  ];

  return {
    pays,
    salaireBrut: salaireBrutXOF,
    primes: primesMontantXOF,
    heuresSuppBrut,
    salaireBrutTotal,
    cotisationsPatronalesTotal,
    détailCotisationsPatronales: patronales,
    cotisationsSalarialesTotal,
    détailCotisationsSalariales: salariales,
    impôtRevenu,
    salaireNetXOF,
    coûtPatronalTotalXOF,
    odPaie,
  };
}

export interface EmployeBatchInput {
  matricule: string;
  nomComplet: string;
  input: InputBulletinPaie;
}

export interface LivreDePaieBatch {
  effectif: number;
  bulletins: { matricule: string; nomComplet: string; bulletin: BulletinPaie }[];
  totalBrutXOF: number;
  totalCotisationsSalarialesXOF: number;
  totalCotisationsPatronalesXOF: number;
  totalImpotsXOF: number;
  totalNetAPayerXOF: number;
  coutTotalEmployeurXOF: number;
  odPaieConsolidee: OdPaie[];
}

export function calculerLivreDePaieBatch(
  employes: EmployeBatchInput[]
): LivreDePaieBatch {
  const bulletins = employes.map((emp) => ({
    matricule: emp.matricule,
    nomComplet: emp.nomComplet,
    bulletin: calculerBulletinPaie(emp.input),
  }));

  const totalBrutXOF = bulletins.reduce((acc, b) => acc + b.bulletin.salaireBrutTotal, 0);
  const totalCotisationsSalarialesXOF = bulletins.reduce(
    (acc, b) => acc + b.bulletin.cotisationsSalarialesTotal,
    0
  );
  const totalCotisationsPatronalesXOF = bulletins.reduce(
    (acc, b) => acc + b.bulletin.cotisationsPatronalesTotal,
    0
  );
  const totalImpotsXOF = bulletins.reduce((acc, b) => acc + b.bulletin.impôtRevenu, 0);
  const totalNetAPayerXOF = bulletins.reduce((acc, b) => acc + b.bulletin.salaireNetXOF, 0);
  const coutTotalEmployeurXOF = bulletins.reduce(
    (acc, b) => acc + b.bulletin.coûtPatronalTotalXOF,
    0
  );

  const odPaieConsolidee: OdPaie[] = [
    {
      compte: "661",
      libellé: "Rémunérations brutes consolidées du personnel",
      débitXOF: totalBrutXOF,
      créditXOF: 0,
    },
    {
      compte: "664",
      libellé: "Charges sociales patronales consolidées",
      débitXOF: totalCotisationsPatronalesXOF,
      créditXOF: 0,
    },
    {
      compte: "422",
      libellé: "Personnel — salaires nets à payer",
      débitXOF: 0,
      créditXOF: totalNetAPayerXOF,
    },
    {
      compte: "431",
      libellé: "Organismes sociaux (part salariale + patronale)",
      débitXOF: 0,
      créditXOF: totalCotisationsSalarialesXOF + totalCotisationsPatronalesXOF,
    },
    {
      compte: "447",
      libellé: "État — Impôts retenus à la source (IR / ITS)",
      débitXOF: 0,
      créditXOF: totalImpotsXOF,
    },
  ];

  return {
    effectif: bulletins.length,
    bulletins,
    totalBrutXOF,
    totalCotisationsSalarialesXOF,
    totalCotisationsPatronalesXOF,
    totalImpotsXOF,
    totalNetAPayerXOF,
    coutTotalEmployeurXOF,
    odPaieConsolidee,
  };
}
