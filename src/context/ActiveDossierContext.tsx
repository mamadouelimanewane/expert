"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface DossierClientContextItem {
  id: string;
  nom: string;
  forme: string;
  pays: string;
  drapeau: string;
  devise: "XOF" | "XAF";
  regimeFiscal: string;
}

const DOSSIERS_DEFAUT: DossierClientContextItem[] = [
  {
    id: "CLI-001",
    nom: "AGRO-INDUSTRIE DU SUD SA",
    forme: "SA avec Conseil",
    pays: "Côte d'Ivoire",
    drapeau: "🇨🇮",
    devise: "XOF",
    regimeFiscal: "Régime Réel Normal",
  },
  {
    id: "CLI-002",
    nom: "SÉNÉGAL NÉGOCE & LOGISTIQUE",
    forme: "SARL",
    pays: "Sénégal",
    drapeau: "🇸🇳",
    devise: "XOF",
    regimeFiscal: "Régime Réel Simplifié",
  },
  {
    id: "CLI-003",
    nom: "CAMEROUN MINES & ÉNERGIE",
    forme: "SA avec DG",
    pays: "Cameroun",
    drapeau: "🇨🇲",
    devise: "XAF",
    regimeFiscal: "Grandes Entreprises (DGE)",
  },
  {
    id: "CLI-004",
    nom: "CABINET AUDIT & EXPERTISE 360",
    forme: "SELAS",
    pays: "UEMOA",
    drapeau: "🌍",
    devise: "XOF",
    regimeFiscal: "Comptabilité Interne Cabinet",
  },
];

const DRAPEAUX_PAYS: Record<string, string> = {
  SN: "🇸🇳",
  Sénégal: "🇸🇳",
  CI: "🇨🇮",
  "Côte d'Ivoire": "🇨🇮",
  CM: "🇨🇲",
  Cameroun: "🇨🇲",
  BJ: "🇧🇯",
  Bénin: "🇧🇯",
  TG: "🇹🇬",
  Togo: "🇹🇬",
  BF: "🇧🇫",
  "Burkina Faso": "🇧🇫",
  ML: "🇲🇱",
  Mali: "🇲🇱",
  GA: "🇬🇦",
  Gabon: "🇬🇦",
};

interface ActiveDossierContextValue {
  dossiers: DossierClientContextItem[];
  dossierActif: DossierClientContextItem;
  setDossierActifById: (id: string) => void;
  setDossierActif: (dossier: DossierClientContextItem) => void;
}

const ActiveDossierContext = createContext<ActiveDossierContextValue>({
  dossiers: DOSSIERS_DEFAUT,
  dossierActif: DOSSIERS_DEFAUT[0],
  setDossierActifById: () => {},
  setDossierActif: () => {},
});

const STORAGE_KEY = "c360_active_dossier_id";

export function ActiveDossierProvider({ children }: { children: React.ReactNode }) {
  const [dossiers, setDossiers] = useState<DossierClientContextItem[]>(DOSSIERS_DEFAUT);
  const [dossierActif, setDossierActifState] = useState<DossierClientContextItem>(DOSSIERS_DEFAUT[0]);

  useEffect(() => {
    let savedId: string | null = null;
    try {
      savedId = localStorage.getItem(STORAGE_KEY);
    } catch {
      savedId = null;
    }

    fetch("/api/clients?limit=25")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list = data?.clients;
        if (!Array.isArray(list) || list.length === 0) return;
        const mapped: DossierClientContextItem[] = list.map((c: any) => {
          const pays = c.country || "SN";
          const estCemac = ["CM", "GA", "CG", "TD", "CF", "GQ", "Cameroun", "Gabon"].includes(pays);
          return {
            id: c.id,
            nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client Cabinet",
            forme: c.legalForm || "Société OHADA",
            pays,
            drapeau: DRAPEAUX_PAYS[pays] || "🌍",
            devise: estCemac ? "XAF" : "XOF",
            regimeFiscal: c.fiscalRegime || "Régime Réel Normal",
          };
        });
        setDossiers(mapped);
        const match = savedId ? mapped.find((d) => d.id === savedId) : undefined;
        setDossierActifState(match || mapped[0]);
      })
      .catch(() => {
        if (savedId) {
          const match = DOSSIERS_DEFAUT.find((d) => d.id === savedId);
          if (match) setDossierActifState(match);
        }
      });
  }, []);

  const setDossierActif = (dossier: DossierClientContextItem) => {
    setDossierActifState(dossier);
    try {
      localStorage.setItem(STORAGE_KEY, dossier.id);
    } catch {
      // Ignorer
    }
  };

  const setDossierActifById = (id: string) => {
    const found = dossiers.find((d) => d.id === id);
    if (found) setDossierActif(found);
  };

  return (
    <ActiveDossierContext.Provider value={{ dossiers, dossierActif, setDossierActifById, setDossierActif }}>
      {children}
    </ActiveDossierContext.Provider>
  );
}

export function useActiveDossier() {
  return useContext(ActiveDossierContext);
}
