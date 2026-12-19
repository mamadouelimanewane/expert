"use client";

import { useEffect } from "react";
import { signalerErreur } from "@/components/surveillance/signaler";

export default function ErreurGlobale({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { signalerErreur(error, { digest: error.digest }); }, [error]);
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", textAlign: "center" }}>
        <h1>Cabinet 360 rencontre un problème</h1>
        <p>L&apos;équipe en a été prévenue automatiquement. Vos données ne sont pas touchées.</p>
        <button onClick={reset} style={{ marginTop: "1rem", padding: "0.6rem 1.2rem", background: "#006B3F", color: "#fff", border: 0, borderRadius: 8 }}>Réessayer</button>
      </body>
    </html>
  );
}
