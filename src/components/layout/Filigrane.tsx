"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { CHEMIN_PIEGE } from "@/lib/securite/anti-aspiration";

/**
 * Filigrane des sessions de démonstration : un motif très léger répète
 * « Démonstration Cabinet 360 », la date et un identifiant de visite. Toute
 * capture d'écran diffusée porte ainsi son origine. Il ne capte aucun clic et
 * disparaît à l'impression des comptes réels (il n'est jamais posé sur eux).
 */
export function FiligraneDemonstration() {
  const { data } = useSession();
  const u = data?.user as { authReelle?: boolean } | undefined;
  const [motif, setMotif] = useState<string | null>(null);
  useEffect(() => {
    const jour = new Date().toLocaleDateString("fr-FR");
    let id = "";
    try {
      id = sessionStorage.getItem("c360-visite") ?? "";
      if (!id) { id = Math.random().toString(36).slice(2, 8).toUpperCase(); sessionStorage.setItem("c360-visite", id); }
    } catch { id = "VISITE"; }
    const texte = `Démonstration Cabinet 360 · ${jour} · ${id}`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='520' height='260'><text x='20' y='150' transform='rotate(-24 260 130)' font-family='Inter, Arial, sans-serif' font-size='15' fill='rgb(15,30,23)' fill-opacity='0.045'>${texte.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`;
    setMotif(`url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`);
  }, []);
  if (!motif || !u || u.authReelle !== false) return null;
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] select-none" style={{ backgroundImage: motif, backgroundRepeat: "repeat" }} />;
}

/** Lien piège : invisible et inaccessible pour un humain, interdit aux robots dans robots.txt. */
export function LienPiege() {
  return (
    <a href={CHEMIN_PIEGE} rel="nofollow noindex" tabIndex={-1} aria-hidden="true" style={{ display: "none" }}>
      Plan complet
    </a>
  );
}
