"use client";

import { useEffect, useState } from "react";
import { BookMarked, Loader2, Plus, Save } from "lucide-react";
import { toast } from "@/lib/toast";

/** Éditeur des règles permanentes du cabinet, appliquées par tous les agents et le collègue IA. */
export function ReglesCabinet() {
  const [texte, setTexte] = useState("");
  const [max, setMax] = useState(6000);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { fetch("/api/ia/consignes").then((r) => r.json()).then((d) => { setTexte(d.consignes ?? ""); setMax(d.max ?? 6000); }).catch(() => {}); }, []);
  const enregistrer = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/ia/consignes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consignes: texte }) });
      const d = await r.json(); if (r.ok) toast.success("Règles enregistrées : elles s'appliquent dès le prochain passage des agents."); else toast.error(d.error);
    } finally { setOccupe(false); }
  };
  return (
    <div className="apix-card p-5 space-y-3">
      <div className="flex items-center gap-2 font-bold"><BookMarked className="h-5 w-5" /> Règles permanentes du cabinet</div>
      <p className="text-sm text-muted-foreground">Ce que vous expliqueriez à tout nouveau collaborateur : vos méthodes, vos seuils, vos conventions d&apos;imputation, votre façon d&apos;écrire aux clients. Chaque agent et le collègue IA les appliquent à chaque réponse.</p>
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={8} maxLength={max}
        placeholder={"- Toujours vouvoyer le client et signer « Le cabinet ».\n- Seuil de signification en audit : 2 % du chiffre d'affaires.\n- Les frais de carburant des véhicules de société vont en 6042.\n- Relancer les pièces manquantes au bout de 7 jours, jamais le vendredi."}
        className="w-full rounded-lg border border-border bg-background p-3 text-sm font-mono" />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{texte.length.toLocaleString("fr-FR")} / {max.toLocaleString("fr-FR")} caractères</span>
        <button onClick={enregistrer} disabled={occupe} className="apix-btn-primary inline-flex items-center gap-2 text-sm">{occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Enregistrer</button>
      </div>
    </div>
  );
}

/** Ajout rapide d'une règle depuis une réponse de l'IA. */
export function RetenirRegle() {
  const [ouvert, setOuvert] = useState(false);
  const [regle, setRegle] = useState("");
  const retenir = async () => {
    const r = await fetch("/api/ia/consignes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ regle }) });
    const d = await r.json();
    if (r.ok) { toast.success("Règle retenue : tous les agents l'appliqueront désormais."); setRegle(""); setOuvert(false); } else toast.error(d.error);
  };
  if (!ouvert) return <button onClick={() => setOuvert(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"><Plus className="h-3.5 w-3.5" /> Retenir une règle du cabinet</button>;
  return (
    <div className="flex gap-2">
      <input value={regle} onChange={(e) => setRegle(e.target.value)} placeholder="Ex. Pour ce type de dépense, impute toujours en 6052." className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm" />
      <button onClick={retenir} disabled={regle.trim().length < 5} className="apix-btn-primary text-sm">Retenir</button>
    </div>
  );
}
