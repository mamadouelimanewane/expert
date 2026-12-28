"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export interface DossierClientContextItem {
  id: string;
  nom: string;
  forme: string;
  pays: string;
  drapeau: string;
  devise: "XOF" | "XAF";
  regimeFiscal: string;
}

const DOSSIER_VIDE: DossierClientContextItem = {
  id: "", nom: "Aucun dossier sélectionné", forme: "", pays: "", drapeau: "—", devise: "XOF", regimeFiscal: "",
};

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
  dossiers: [],
  dossierActif: DOSSIER_VIDE,
  setDossierActifById: () => {},
  setDossierActif: () => {},
});

const STORAGE_KEY = "c360_active_dossier_id";
export const EVENEMENT_DOSSIER = "c360:dossier-actif";

export function ActiveDossierProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [dossiers, setDossiers] = useState<DossierClientContextItem[]>([]);
  const [dossierActif, setDossierActifState] = useState<DossierClientContextItem>(DOSSIER_VIDE);

  useEffect(() => {
    if (pathname === "/" || pathname === "/login" || pathname === "/decouvrir" || pathname === "/abonnement" || pathname === "/mes-espaces" || pathname === "/tableau-de-bord-essai" || pathname.startsWith("/espace/") || pathname.startsWith("/portal")) {
      setDossiers([]);
      setDossierActifState(DOSSIER_VIDE);
      return;
    }
    const controller = new AbortController();
    let savedId: string | null = null;
    try {
      savedId = localStorage.getItem(STORAGE_KEY);
    } catch {
      savedId = null;
    }

    fetch("/api/clients?limit=25", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list = data?.clients;
        if (!Array.isArray(list) || list.length === 0) { setDossiers([]); setDossierActifState(DOSSIER_VIDE); return; }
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
        if (controller.signal.aborted) return;
        setDossiers([]);
        setDossierActifState(DOSSIER_VIDE);
      });
    return () => controller.abort();
  }, [pathname]);

  const setDossierActif = (dossier: DossierClientContextItem) => {
    setDossierActifState(dossier);
    try {
      localStorage.setItem(STORAGE_KEY, dossier.id);
    } catch {
      // Ignorer
    }
    // Les écrans ouverts suivent le dossier choisi en haut (voir useDossierSynchronise).
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENEMENT_DOSSIER, { detail: { id: dossier.id, source: "barre" } }));
  };

  // Un écran a changé de dossier dans sa propre liste : la barre du haut suit.
  useEffect(() => {
    const suivre = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; source?: string }>).detail;
      if (!d?.id || d.source === "barre") return;
      const found = dossiers.find((x) => x.id === d.id);
      if (found) setDossierActifState(found);
    };
    window.addEventListener(EVENEMENT_DOSSIER, suivre);
    return () => window.removeEventListener(EVENEMENT_DOSSIER, suivre);
  }, [dossiers]);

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
