"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Eye } from "lucide-react";

/**
 * Ouvre la démonstration partagée sans compte (dossiers fictifs), comme le bouton de la page de connexion.
 * Aucun mot de passe réel : la phase de test ouvre une session de démonstration pour ce compte de visite.
 */
export function BoutonDemonstration({ className = "", libelle = "Visiter la démonstration" }: { className?: string; libelle?: string }) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(false);
  const ouvrir = async () => {
    setOccupe(true);
    setErreur(false);
    const r = await signIn("credentials", { redirect: false, email: "visite@demonstration.cabinet360.sn", password: "visite-de-la-demonstration" });
    if (r?.ok && !r.error) window.location.href = "/bi";
    else { setErreur(true); setOccupe(false); }
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={ouvrir} disabled={occupe} className={className}>
        <Eye size={18} /> {occupe ? "Ouverture…" : libelle}
      </button>
      {erreur && <span className="mt-1 text-xs text-[#ffd6d6]">La démonstration n&apos;est pas disponible pour le moment.</span>}
    </span>
  );
}
