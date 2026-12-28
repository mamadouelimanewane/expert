"use client";

import { useCallback, useEffect, useState } from "react";
import { BookMarked, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { confirmer } from "@/components/ui/Confirmation";

type Fiche = { id: string; titre: string; categorie: string; contenu: string; actif: boolean; updatedAt: string };
const CATEGORIES: Record<string, string> = { PROCEDURE: "Procédure", MODELE: "Modèle de courrier", BAREME: "Barème et tarifs", VOCABULAIRE: "Vocabulaire du cabinet", AUTRE: "Autre" };
const VIDE = { id: "", titre: "", categorie: "PROCEDURE", contenu: "", actif: true };

export default function ConnaissancesPage() {
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [f, setF] = useState(VIDE);
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(() => { fetch("/api/agents/connaissances").then((r) => r.json()).then((d) => setFiches(d.fiches ?? [])).catch(() => {}); }, []);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/connaissances", { method: f.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f.id ? f : { titre: f.titre, categorie: f.categorie, contenu: f.contenu, actif: f.actif }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Enregistrement impossible."); return; }
      toast.success(f.id ? "Fiche mise à jour." : "Fiche ajoutée : les agents s'en serviront dès leur prochain passage."); setF(VIDE); charger();
    } finally { setOccupe(false); }
  };
  const supprimer = async (x: Fiche) => {
    if (!(await confirmer(`Supprimer la fiche « ${x.titre} » ?`))) return;
    const r = await fetch(`/api/agents/connaissances?id=${x.id}`, { method: "DELETE" });
    const d = await r.json(); if (!r.ok) toast.error(d.error ?? "Suppression impossible."); charger();
  };
  const basculer = async (x: Fiche) => { const r = await fetch("/api/agents/connaissances", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: x.id, actif: !x.actif }) }); if (!r.ok) toast.error("Action impossible."); charger(); };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Assistants IA</p>
        <h1 className="page-title flex items-center gap-2"><BookMarked className="h-6 w-6" /> Connaissances du cabinet</h1>
        <p className="page-subtitle max-w-3xl">Vos procédures, modèles de courrier, barèmes et votre vocabulaire. Les agents (analyste, agents personnalisés) reçoivent les fiches utiles à chaque tâche et les respectent. Le vocabulaire est toujours transmis. Réservé aux administrateurs et aux experts.</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">{f.id ? "Modifier la fiche" : "Nouvelle fiche"}</h2>
        <div className="flex flex-wrap gap-3">
          <label className="flex min-w-[260px] flex-1 flex-col gap-1 text-xs font-semibold text-muted-foreground">Titre<input value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} placeholder="Ex. : Procédure de relance des pièces" className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Catégorie<select value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Contenu<textarea value={f.contenu} onChange={(e) => setF({ ...f, contenu: e.target.value })} rows={6} maxLength={8000} placeholder="Ex. : Nous relançons le client le 5 du mois par WhatsApp, puis par e-mail le 10. Toujours vouvoyer. Signer « Le cabinet »." className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
        <div className="flex gap-2">
          <button type="button" disabled={occupe} onClick={enregistrer} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{occupe && <Loader2 size={15} className="animate-spin" />} {f.id ? "Enregistrer" : "Ajouter la fiche"}</button>
          {f.id && <button type="button" onClick={() => setF(VIDE)} className="rounded-lg border border-border px-4 py-2 text-sm">Annuler</button>}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-bold">Fiches ({fiches.length})</h2>
        {fiches.length === 0 ? <p className="text-xs text-muted-foreground">Aucune fiche. Commencez par votre vocabulaire et votre procédure de relance.</p> : (
          <ul className="divide-y divide-border">{fiches.map((x) => (
            <li key={x.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{x.titre} <span className="ml-1 rounded bg-muted px-1.5 text-[10px] font-bold">{CATEGORIES[x.categorie] ?? x.categorie}</span>{!x.actif && <span className="ml-1 rounded bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">désactivée</span>}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{x.contenu}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => basculer(x)} className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold">{x.actif ? "Désactiver" : "Activer"}</button>
                <button type="button" onClick={() => setF({ id: x.id, titre: x.titre, categorie: x.categorie, contenu: x.contenu, actif: x.actif })} aria-label={`Modifier ${x.titre}`} className="rounded-lg border border-border p-1.5"><Pencil size={14} /></button>
                <button type="button" onClick={() => supprimer(x)} aria-label={`Supprimer ${x.titre}`} className="rounded-lg border border-border p-1.5 text-red-700"><Trash2 size={14} /></button>
              </div>
            </li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}
