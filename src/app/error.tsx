"use client";

import { useEffect } from "react";
import Link from "next/link";
import { signalerErreur } from "@/components/surveillance/signaler";

// Écran d'erreur commun : l'erreur est signalée à l'équipe, l'utilisateur peut réessayer.
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { signalerErreur(error, { digest: error.digest }); }, [error]);
  return (
    <div className="mx-auto max-w-xl p-10 text-center">
      <h1 className="text-xl font-bold">Cet écran a rencontré un problème</h1>
      <p className="mt-2 text-sm text-muted-foreground">L&apos;équipe Cabinet 360 en a été prévenue automatiquement. Vos données ne sont pas touchées.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button onClick={reset} className="apix-btn-primary">Réessayer</button>
        <Link href="/dashboard" className="rounded-lg border border-border px-4 py-2 text-sm">Tableau de bord</Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-muted-foreground">Référence : {error.digest}</p>}
    </div>
  );
}
