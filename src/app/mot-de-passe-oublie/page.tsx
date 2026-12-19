"use client";

import { useState } from "react";
import Link from "next/link";
import { CadreCompte, bouton, champ } from "@/components/compte/CadreCompte";

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault(); setOccupe(true); setErreur("");
    try {
      const r = await fetch("/api/compte/oubli", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await r.json();
      if (!r.ok) setErreur(d.error ?? "Réessayez dans un instant."); else setMessage(d.message);
    } catch { setErreur("Connexion impossible. Réessayez dans un instant."); } finally { setOccupe(false); }
  };
  return (
    <CadreCompte titre="Mot de passe oublié">
      {message ? (
        <p style={{ background: "#ecfdf5", color: "#065f46", padding: "1rem", borderRadius: "10px", fontSize: "0.95rem" }}>{message}</p>
      ) : (
        <form onSubmit={envoyer}>
          <p style={{ fontSize: "0.9rem", color: "#475569", marginBottom: "1rem" }}>Saisissez l&apos;adresse de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          <label htmlFor="email" style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.4rem" }}>Adresse e-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={{ ...champ, marginBottom: "1.25rem" }} />
          {erreur && <p role="alert" style={{ color: "#b91c1c", fontSize: "0.875rem", marginBottom: "1rem" }}>{erreur}</p>}
          <button type="submit" disabled={occupe} style={{ ...bouton, opacity: occupe ? 0.6 : 1 }}>{occupe ? "Envoi…" : "Recevoir le lien"}</button>
        </form>
      )}
      <p style={{ textAlign: "center", marginTop: "1.25rem", fontSize: "0.9rem" }}><Link href="/login" style={{ color: "#006B3F", fontWeight: 600 }}>← Retour à la connexion</Link></p>
    </CadreCompte>
  );
}
