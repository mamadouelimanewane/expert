"use client";

import { useEffect, useState } from "react";
import { Loader2, Presentation, RotateCcw } from "lucide-react";

export default function DemoPage() {
  const [etat, setEtat] = useState<{ installe?: boolean; nom?: string; clients?: number; ecritures?: number; error?: string } | null>(null);
  const [email, setEmail] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [resultat, setResultat] = useState<{ lienPresentateur?: string; presentateur?: string; ecritures?: number; factures?: number; error?: string } | null>(null);
  const charger = () => fetch("/api/admin/demo").then((r) => r.json()).then(setEtat).catch(() => {});
  useEffect(() => { charger(); }, []);
  const installer = async () => {
    if (etat?.installe && !confirm("Remettre la démonstration à zéro ? Toutes les données du cabinet de démonstration (et seulement elles) seront effacées puis recréées.")) return;
    setOccupe(true); setResultat(null);
    try { const r = await fetch("/api/admin/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }); setResultat(await r.json()); charger(); } finally { setOccupe(false); }
  };
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Presentation /> Cabinet de démonstration</h1>
        <p className="page-subtitle">Un cabinet fictif complet (« Teranga Conseil & Audit »), séparé de tous les autres : 9 collaborateurs, 15 clients variés, une année d&apos;écritures équilibrées, missions, honoraires, déclarations et paie. Toutes les données sont inventées.</p>
      </div>
      {etat?.error && <p className="text-sm text-[#B91C1C]">{etat.error}</p>}
      {etat && !etat.error && (
        <div className="apix-card space-y-4 p-5">
          <p className="text-sm">{etat.installe ? <>Installé : <b>{etat.nom}</b> — {etat.clients} clients, {etat.ecritures} écritures.</> : "Pas encore installé."}</p>
          <label className="block text-sm font-medium">Adresse du compte de présentation (dédiée à la démonstration, différente de votre compte habituel)
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="presentation@votre-domaine.sn" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <button onClick={installer} disabled={occupe || !email} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{occupe ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />} {etat.installe ? "Remettre la démonstration à zéro" : "Installer la démonstration"}</button>
          <p className="text-xs text-muted-foreground">Comptez une à deux minutes. À faire le matin de chaque démonstration.</p>
        </div>
      )}
      {resultat?.error && <p className="text-sm text-[#B91C1C]">{resultat.error}</p>}
      {resultat?.lienPresentateur && (
        <div className="apix-card border-2 border-primary p-5 text-sm">
          <p className="font-semibold">Démonstration prête : {resultat.ecritures} écritures, {resultat.factures} factures.</p>
          <p className="mt-2">Ouvrez ce lien pour choisir le mot de passe du compte {resultat.presentateur} (valable 7 jours, une fois) :</p>
          <code className="mt-2 block break-all rounded bg-muted p-2 text-xs">{resultat.lienPresentateur}</code>
        </div>
      )}
    </div>
  );
}
