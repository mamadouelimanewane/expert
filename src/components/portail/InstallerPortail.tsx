"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

// Fait du portail une application sur le téléphone du client : manifeste
// propre à son espace (l'icône ouvre directement son portail), bouton
// d'installation sur Android, explication pour l'iPhone.

type InvitationInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallerPortail({ token, accent }: { token: string; accent: string }) {
  const [invitation, setInvitation] = useState<InvitationInstallation | null>(null);
  const [ios, setIos] = useState(false);
  const [masque, setMasque] = useState(true);

  useEffect(() => {
    // Manifeste du portail à la place de celui de l'application du cabinet.
    let lien = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!lien) { lien = document.createElement("link"); lien.rel = "manifest"; document.head.appendChild(lien); }
    lien.href = `/api/portal/manifeste?token=${encodeURIComponent(token)}`;

    const installe = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let ferme = false;
    try { ferme = localStorage.getItem("c360-installer-ferme") === "1"; } catch { /* stockage indisponible */ }
    if (installe || ferme) return;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setMasque(false);
    const surInvitation = (e: Event) => { e.preventDefault(); setInvitation(e as InvitationInstallation); };
    window.addEventListener("beforeinstallprompt", surInvitation);
    return () => window.removeEventListener("beforeinstallprompt", surInvitation);
  }, [token]);

  if (masque || (!invitation && !ios)) return null;
  const fermer = () => { setMasque(true); try { localStorage.setItem("c360-installer-ferme", "1"); } catch { /* rien */ } };

  return (
    <div className="max-w-5xl mx-auto px-5 mt-4">
      <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-sm">
        <Download className="w-5 h-5 shrink-0" style={{ color: accent }} />
        <p className="flex-1 text-[#334155]">
          {ios ? <>Ajoutez votre espace sur l'écran d'accueil : touchez <Share className="inline w-4 h-4" /> puis « Sur l'écran d'accueil ».</> : "Installez votre espace sur ce téléphone : photos de reçus, demandes et paiements en un geste."}
        </p>
        {invitation && (
          <button onClick={async () => { await invitation.prompt(); await invitation.userChoice; setInvitation(null); setMasque(true); }} className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#FFFFFF]" style={{ background: accent }}>Installer</button>
        )}
        <button onClick={fermer} aria-label="Fermer" className="text-[#94A3B8]"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

/** Connexion de l'assistant IA du client (Claude, ChatGPT…) à son espace, en lecture seule. */
export function AssistantPortail({ token }: { token: string }) {
  const [ouvert, setOuvert] = useState(false);
  const adresse = typeof window !== "undefined" ? `${window.location.origin}/api/portal/mcp` : "/api/portal/mcp";
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-sm">
      <button onClick={() => setOuvert(!ouvert)} className="font-bold text-[#0F172A]">Interroger votre cabinet depuis votre assistant IA {ouvert ? "▴" : "▾"}</button>
      {ouvert && (
        <div className="mt-2 space-y-2 text-[#475569]">
          <p>Si vous utilisez Claude, ChatGPT ou un autre assistant compatible MCP, ajoutez un connecteur personnalisé avec cette adresse et votre clé : il pourra vous dire ce que le cabinet attend de vous, vos échéances, vos honoraires et vos documents à signer. Lecture seule.</p>
          <p className="break-all rounded bg-[#F1F5F9] p-2 font-mono text-xs">Adresse : {adresse}</p>
          <p className="break-all rounded bg-[#F1F5F9] p-2 font-mono text-xs">En-tête : Authorization: Bearer {token}</p>
          <p className="text-xs">Cette clé est celle de votre lien personnel : ne la partagez pas. Votre cabinet peut la remplacer à tout moment.</p>
        </div>
      )}
    </div>
  );
}
