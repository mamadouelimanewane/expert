"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { CadreCompte, bouton, champ } from "@/components/compte/CadreCompte";

// Page commune au mot de passe oublié et à l'invitation d'un collaborateur.
export default function DefinirMotDePassePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [etat, setEtat] = useState<{ valide: boolean; type?: string; prenom?: string; email?: string } | null>(null);
  const [mdp, setMdp] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [fini, setFini] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [voir, setVoir] = useState(false);
  useEffect(() => { fetch(`/api/compte/definir?jeton=${encodeURIComponent(token)}`).then((r) => r.json()).then(setEtat).catch(() => setEtat({ valide: false })); }, [token]);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault(); if (occupe) return; setErreur("");
    if (mdp !== confirmation) { setErreur("Les deux mots de passe ne sont pas identiques."); return; }
    setOccupe(true);
    try {
      const r = await fetch("/api/compte/definir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton: token, motDePasse: mdp }) });
      const d = await r.json();
      if (!r.ok) setErreur(d.error); else setFini(true);
    } catch { setErreur("Connexion impossible. Réessayez."); } finally { setOccupe(false); }
  };

  const invitation = etat?.type === "INVITATION";
  return (
    <CadreCompte titre={invitation ? "Bienvenue sur Cabinet 360" : "Choisir un nouveau mot de passe"}>
      {!etat ? <p style={{ textAlign: "center" }}>Vérification du lien…</p>
        : !etat.valide ? (
          <div>
            <p style={{ background: "#fef2f2", color: "#991b1b", padding: "1rem", borderRadius: "10px", fontSize: "0.95rem" }}>Ce lien n&apos;est plus valable : il a expiré ou a déjà servi.</p>
            <p style={{ textAlign: "center", marginTop: "1rem" }}><Link href="/mot-de-passe-oublie" style={{ color: "#006B3F", fontWeight: 600 }}>Demander un nouveau lien</Link></p>
          </div>
        ) : fini ? (
          <div>
            <p style={{ background: "#ecfdf5", color: "#065f46", padding: "1rem", borderRadius: "10px" }}>Votre mot de passe est enregistré.</p>
            <Link href={`/login?email=${encodeURIComponent(etat.email ?? "")}`} style={{ ...bouton, display: "block", textAlign: "center", textDecoration: "none", marginTop: "1rem" }}>Se connecter</Link>
          </div>
        ) : (
          <form onSubmit={envoyer}>
            <p style={{ fontSize: "0.9rem", color: "#475569", marginBottom: "1rem" }}>{invitation ? `Bonjour ${etat.prenom}, choisissez votre mot de passe pour le compte ${etat.email}.` : `Compte ${etat.email}.`} Au moins 12 caractères, avec trois types parmi minuscules, majuscules, chiffres et symboles. Une courte phrase fonctionne bien : « Baobab-Lumière-47 ».</p>
            <label htmlFor="mdp" style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.4rem" }}>Nouveau mot de passe</label>
            <input id="mdp" type={voir ? "text" : "password"} autoComplete="new-password" required minLength={12} value={mdp} onChange={(e) => setMdp(e.target.value)} style={{ ...champ, marginBottom: "1rem" }} />
            <label htmlFor="mdp2" style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.4rem" }}>Confirmer</label>
            <input id="mdp2" type={voir ? "text" : "password"} autoComplete="new-password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} style={{ ...champ, marginBottom: "0.75rem" }} />
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", color: "#475569", marginBottom: "1.25rem", cursor: "pointer" }}>
              <input type="checkbox" checked={voir} onChange={(e) => setVoir(e.target.checked)} /> Afficher les mots de passe
            </label>
            {erreur && <p role="alert" style={{ color: "#b91c1c", fontSize: "0.875rem", marginBottom: "1rem" }}>{erreur}</p>}
            <button type="submit" disabled={occupe} style={{ ...bouton, opacity: occupe ? 0.6 : 1 }}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
          </form>
        )}
    </CadreCompte>
  );
}
