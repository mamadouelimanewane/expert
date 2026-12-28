"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Loader2, Pause, Play, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { SelecteurDossier, useDossiers } from "@/components/agents/commun";
import { confirmer } from "@/components/ui/Confirmation";

type Mission = { id: string; nom: string; agent: string; portee: string; clientId: string | null; frequence: string; redaction: boolean; destinataires: string[]; actif: boolean; prochainLancementAt: string; dernierLancementAt: string | null; dernierRunId: string | null; derniereErreur: string | null };
type Utilisateur = { id: string; firstName: string | null; lastName: string | null; email: string };
type Perso = { id: string; nom: string; portee: string };

const nomAgent = (a: string, persos: Perso[]) => a === "ANALYSTE" ? "Analyste" : a === "PLANIFICATEUR" ? "Planificateur" : `Agent « ${persos.find((p) => `PERSO:${p.id}` === a)?.nom ?? "personnalisé"} »`;
const lienRapport = (m: Mission) => m.dernierRunId ? (m.agent === "PLANIFICATEUR" ? `/agents/planificateur?run=${m.dernierRunId}` : m.agent === "ANALYSTE" ? `/agents/analyste?run=${m.dernierRunId}` : "/agents/personnalises") : null;

export default function MissionsPage() {
  const dossiers = useDossiers();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [persos, setPersos] = useState<Perso[]>([]);
  const [moi, setMoi] = useState("");
  const [occupe, setOccupe] = useState<string>("");
  const [f, setF] = useState({ nom: "Analyse mensuelle", agent: "ANALYSTE", portee: "DOSSIER", clientId: "", frequence: "MENSUELLE", redaction: true, destinataires: [] as string[] });

  const charger = useCallback(() => {
    fetch("/api/agents/missions").then((r) => r.json()).then((d) => { setMissions(d.missions ?? []); setUtilisateurs(d.utilisateurs ?? []); setPersos(d.agentsPersonnalises ?? []); setMoi(d.moi ?? ""); }).catch(() => {});
  }, []);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => { if (moi && !f.destinataires.length) setF((x) => ({ ...x, destinataires: [moi] })); }, [moi, f.destinataires.length]);

  const creer = async () => {
    setOccupe("creer");
    try {
      const r = await fetch("/api/agents/missions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, clientId: f.clientId || null, portee: f.agent === "PLANIFICATEUR" ? "DOSSIER" : f.portee }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Création impossible."); return; }
      toast.success(`Mission créée : premier passage le ${new Date(d.prochainLancementAt).toLocaleDateString("fr-FR")}.`); charger();
    } finally { setOccupe(""); }
  };
  const action = async (m: Mission, quoi: "lancer" | "basculer" | "supprimer") => {
    if (quoi === "supprimer" && !(await confirmer(`Supprimer la mission « ${m.nom} » ? Les rapports déjà produits sont conservés.`))) return;
    setOccupe(m.id);
    try {
      const r = quoi === "lancer" ? await fetch("/api/agents/missions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id, lancer: true }) })
        : quoi === "basculer" ? await fetch("/api/agents/missions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id, actif: !m.actif }) })
        : await fetch(`/api/agents/missions?id=${m.id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok || d.ok === false) { toast.error(d.error ?? d.erreur ?? "Action impossible."); } else if (quoi === "lancer") toast.success("Mission exécutée : le rapport est dans la boîte de réception des destinataires.");
      charger();
    } finally { setOccupe(""); }
  };

  const nomDossier = (id: string | null) => dossiers.find((d) => d.id === id)?.nom ?? "—";

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Assistants IA</p>
        <h1 className="page-title flex items-center gap-2"><CalendarClock className="h-6 w-6" /> Missions planifiées des agents</h1>
        <p className="page-subtitle max-w-3xl">Confiez à un agent un travail récurrent : il le fait chaque lundi ou chaque début de mois, et dépose son rapport dans la boîte de réception des personnes choisies. Créer une mission est réservé aux administrateurs et aux experts.</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Nouvelle mission</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Nom<input value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Agent
            <select value={f.agent} onChange={(e) => setF({ ...f, agent: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              <option value="ANALYSTE">Analyste</option><option value="PLANIFICATEUR">Planificateur (trésorerie)</option>
              {persos.map((p) => <option key={p.id} value={`PERSO:${p.id}`}>Agent « {p.nom} »</option>)}
            </select>
          </label>
          {f.agent === "ANALYSTE" && <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Portée
            <select value={f.portee} onChange={(e) => setF({ ...f, portee: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="DOSSIER">Un dossier</option><option value="PORTEFEUILLE">Tout le portefeuille</option></select>
          </label>}
          {(f.agent === "PLANIFICATEUR" || f.portee === "DOSSIER") && <SelecteurDossier dossiers={dossiers} valeur={f.clientId} onChange={(v) => setF({ ...f, clientId: v })} />}
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Fréquence
            <select value={f.frequence} onChange={(e) => setF({ ...f, frequence: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="HEBDOMADAIRE">Chaque lundi</option><option value="MENSUELLE">Le 2 de chaque mois</option></select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs"><input type="checkbox" checked={f.redaction} onChange={(e) => setF({ ...f, redaction: e.target.checked })} /> Note rédigée par l&apos;IA</label>
        </div>
        <fieldset className="flex flex-wrap gap-3 text-xs"><legend className="mb-1 font-semibold text-muted-foreground">Destinataires du rapport</legend>
          {utilisateurs.map((u) => <label key={u.id} className="flex items-center gap-1.5"><input type="checkbox" checked={f.destinataires.includes(u.id)} onChange={() => setF({ ...f, destinataires: f.destinataires.includes(u.id) ? f.destinataires.filter((x) => x !== u.id) : [...f.destinataires, u.id] })} />{[u.firstName, u.lastName].filter(Boolean).join(" ") || u.email}</label>)}
        </fieldset>
        <button type="button" disabled={occupe === "creer"} onClick={creer} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{occupe === "creer" && <Loader2 size={15} className="animate-spin" />} Créer la mission</button>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-bold">Missions du cabinet ({missions.length})</h2>
        {missions.length === 0 ? <p className="text-xs text-muted-foreground">Aucune mission. Commencez par une analyse mensuelle de vos principaux dossiers.</p> : (
          <ul className="divide-y divide-border">
            {missions.map((m) => { const lien = lienRapport(m); return (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{m.nom} {!m.actif && <span className="ml-1 rounded bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">suspendue</span>}</p>
                  <p className="text-xs text-muted-foreground">{nomAgent(m.agent, persos)} · {m.portee === "DOSSIER" ? nomDossier(m.clientId) : "tout le portefeuille"} · {m.frequence === "HEBDOMADAIRE" ? "chaque lundi" : "le 2 du mois"} · prochain passage {new Date(m.prochainLancementAt).toLocaleDateString("fr-FR")}</p>
                  {m.derniereErreur && <p className="text-xs text-red-700">Dernier passage en échec : {m.derniereErreur}</p>}
                  {lien && <Link href={lien} className="text-xs font-bold text-primary">Voir le dernier rapport</Link>}
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" disabled={!!occupe} onClick={() => action(m, "lancer")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted">{occupe === m.id ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Lancer maintenant</button>
                  <button type="button" disabled={!!occupe} onClick={() => action(m, "basculer")} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted">{m.actif ? <><Pause size={13} /> Suspendre</> : <><Play size={13} /> Reprendre</>}</button>
                  <button type="button" disabled={!!occupe} onClick={() => action(m, "supprimer")} aria-label={`Supprimer la mission ${m.nom}`} className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </li>); })}
          </ul>
        )}
      </section>
    </div>
  );
}
