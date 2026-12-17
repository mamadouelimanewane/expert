"use client";

import { useState } from "react";
import { ExternalLink, Loader2, Minimize2, Maximize2, X } from "lucide-react";

// Fenêtre de visioconférence Jitsi. Quand le serveur l'autorise (JaaS ou
// serveur du cabinet), la réunion s'affiche dans l'application ; avec le
// serveur public, elle s'ouvre dans un nouvel onglet (l'intégration y est
// coupée au bout de 5 minutes et la connexion du modérateur est impossible
// dans une iframe).

export type AccesVisio = { mode: "PUBLIC" | "JAAS" | "AUTO_HEBERGE"; domaine: string; salle: string; url: string; jeton: string | null; integrable: boolean };

/**
 * Rejoint une visio. L'onglet est ouvert dès le clic (avant la requête) pour
 * ne pas être bloqué par le navigateur, puis refermé si la visio s'affiche ici.
 */
export async function rejoindreVisio(obtenir: () => Promise<AccesVisio | null>, afficher: (a: AccesVisio) => void): Promise<string | null> {
  const onglet = typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  try {
    const acces = await obtenir();
    if (!acces) { onglet?.close(); return "Visio introuvable."; }
    if (acces.integrable) { onglet?.close(); afficher(acces); return null; }
    if (onglet) { onglet.opener = null; onglet.location.href = acces.url; } else window.location.href = acces.url;
    return null;
  } catch {
    onglet?.close();
    return "Impossible de rejoindre la visio.";
  }
}

export function FenetreVisio({ acces, fermer }: { acces: AccesVisio; fermer: () => void }) {
  const [reduite, setReduite] = useState(false);
  const [chargee, setChargee] = useState(false);
  return (
    <div className={reduite
      ? "fixed bottom-4 right-4 z-[60] h-[220px] w-[360px] overflow-hidden rounded-2xl border border-[#334155] bg-[#0F172A] shadow-2xl"
      : "fixed inset-0 z-[60] flex flex-col bg-[#0F172A] p-2 sm:p-4"}>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="text-sm font-semibold text-[#F8FAFC]">Visioconférence</span>
        <div className="flex items-center gap-1">
          <a href={acces.url} target="_blank" rel="noopener noreferrer" className="rounded p-1.5 text-[#CBD5E1] hover:bg-[#1E293B]" title="Ouvrir dans un onglet"><ExternalLink className="h-4 w-4" /></a>
          <button onClick={() => setReduite((r) => !r)} className="rounded p-1.5 text-[#CBD5E1] hover:bg-[#1E293B]" title={reduite ? "Agrandir" : "Réduire"}>
            {reduite ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </button>
          <button onClick={fermer} className="rounded p-1.5 text-[#CBD5E1] hover:bg-[#7F1D1D]" title="Quitter la visio"><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="relative flex-1 overflow-hidden rounded-xl" style={reduite ? { height: 180 } : undefined}>
        {!chargee && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-[#CBD5E1]" /></div>}
        <iframe src={acces.url} title="Visioconférence" onLoad={() => setChargee(true)}
          allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
          className="h-full w-full border-0" />
      </div>
    </div>
  );
}
