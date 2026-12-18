"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type Invitation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Propose d'installer Cabinet 360 sur le téléphone du collaborateur (l'icône ouvre « Ma journée »). */
export function InstallerApplication() {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [ios, setIos] = useState(false);
  const [masque, setMasque] = useState(true);
  useEffect(() => {
    const installe = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let ferme = false;
    try { ferme = localStorage.getItem("c360-app-installer-ferme") === "1"; } catch { /* rien */ }
    if (installe || ferme) return;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setMasque(false);
    const f = (e: Event) => { e.preventDefault(); setInvitation(e as Invitation); };
    window.addEventListener("beforeinstallprompt", f);
    return () => window.removeEventListener("beforeinstallprompt", f);
  }, []);
  if (masque || (!invitation && !ios)) return null;
  const fermer = () => { setMasque(true); try { localStorage.setItem("c360-app-installer-ferme", "1"); } catch { /* rien */ } };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm">
      <Download className="h-5 w-5 shrink-0 text-primary" />
      <p className="flex-1">{ios ? <>Installez Cabinet 360 sur ce téléphone : touchez <Share className="inline h-4 w-4" /> puis « Sur l&apos;écran d&apos;accueil ».</> : "Installez Cabinet 360 sur ce téléphone : votre journée, vos e-mails et le scan de pièces en un geste."}</p>
      {invitation && <button onClick={async () => { await invitation.prompt(); await invitation.userChoice; setInvitation(null); setMasque(true); }} className="apix-btn-primary text-xs">Installer</button>}
      <button onClick={fermer} aria-label="Fermer" className="text-muted-foreground"><X className="h-4 w-4" /></button>
    </div>
  );
}
