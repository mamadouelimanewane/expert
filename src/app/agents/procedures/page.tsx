"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, Plus, Trash2, Zap } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";
import { toast } from "@/lib/toast";
import { libelleDeclencheur } from "@/lib/procedures/procedures";

// Routines automatiques du cabinet : décrites par le cabinet, exécutées par les agents, journalisées.

type ActionDef = { libelle: string; detail: string; lien: string };
type Procedure = { id: string; nom: string; action: string; frequence: string; jour: number; actif: boolean; prochainLancementAt: string; dernierLancementAt: string | null; derniereErreur: string | null; destinataires: string[] };
type Journal = { id: string; statut: string; createdAt: string; lanceParId: string | null; resultat: { nom: string; resume: string; actions: { client?: string | null; description: string; lien?: string | null }[] } };
type Reponse = { actions: Record<string, ActionDef>; procedures: Procedure[]; journal: Journal[]; equipe: { id: string; firstName: string; lastName: string }[]; peutConfigurer: boolean };

const champ = "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const dt = (s: string) => new Date(s).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function ProceduresPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [form, setForm] = useState({ nom: "", action: "RELANCE_PIECES", frequence: "MENSUELLE", jour: 5, destinataires: [] as string[] });
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);

  const charger = useCallback(() => { fetch("/api/agents/procedures").then((r) => r.json()).then(setD).catch(() => toast.error("Chargement impossible.")); }, []);
  useEffect(() => { charger(); }, [charger]);

  const appel = async (methode: string, corps: object | null, url = "/api/agents/procedures") => {
    const r = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Échec.");
    return j;
  };

  const creer = async () => {
    setOccupe("creer");
    try { await appel("POST", form); toast.success("Routine créée."); setForm({ ...form, nom: "" }); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };
  const lancer = async (id: string) => {
    setOccupe(id);
    try { const j = await appel("POST", { id, lancer: true }); toast.success(j.journal?.resume ?? "Routine lancée."); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  if (!d) return <LoadingState label="Chargement des procédures…" />;
  const nomUtilisateur = (id: string | null) => { const u = d.equipe.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : "automatique"; };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <EnTetePage
        surtitre="Agents IA"
        titre="Routines automatiques"
        description="Décrivez les routines du cabinet : ce qu'il faut faire et quand. Les agents les exécutent à l'heure dite et préparent le travail — messages prêts à envoyer, recalculs, alertes — sans rien envoyer seuls. Chaque passage est consigné ci-dessous, action par action."
      />

      {d.peutConfigurer && (
        <section className="apix-card p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Nouvelle routine</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-4">
            <label className="text-sm font-medium md:col-span-2">Nom<input className={champ} value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Ex. Relance des pièces du mois" /></label>
            <label className="text-sm font-medium md:col-span-2">Action
              <select className={champ} value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>{Object.entries(d.actions).map(([k, a]) => <option key={k} value={k}>{a.libelle}</option>)}</select>
              <span className="text-xs font-normal text-muted-foreground">{d.actions[form.action]?.detail}</span>
            </label>
            <label className="text-sm font-medium">Fréquence
              <select className={champ} value={form.frequence} onChange={(e) => setForm({ ...form, frequence: e.target.value, jour: e.target.value === "HEBDOMADAIRE" ? 1 : 5 })}><option value="MENSUELLE">Chaque mois</option><option value="HEBDOMADAIRE">Chaque semaine</option></select>
            </label>
            <label className="text-sm font-medium">{form.frequence === "HEBDOMADAIRE" ? "Jour de la semaine" : "Jour du mois"}
              {form.frequence === "HEBDOMADAIRE"
                ? <select className={champ} value={form.jour} onChange={(e) => setForm({ ...form, jour: Number(e.target.value) })}>{["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"].map((j, i) => <option key={j} value={i + 1}>{j}</option>)}</select>
                : <input type="number" min={1} max={28} className={champ} value={form.jour} onChange={(e) => setForm({ ...form, jour: Number(e.target.value) })} />}
            </label>
            <label className="text-sm font-medium md:col-span-2">Prévenir
              <select multiple className={`${champ} h-20`} value={form.destinataires} onChange={(e) => setForm({ ...form, destinataires: [...e.target.selectedOptions].map((o) => o.value) })}>{d.equipe.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}</select>
              <span className="text-xs font-normal text-muted-foreground">Sans choix, vous êtes prévenu. Ctrl ou Cmd pour en choisir plusieurs.</span>
            </label>
          </div>
          <button type="button" onClick={creer} disabled={occupe === "creer"} className="apix-btn mt-3 inline-flex items-center gap-1.5"><Plus className="h-4 w-4" /> Créer la routine</button>
        </section>
      )}

      <section className="apix-card p-0">
        <h2 className="border-b border-border p-4 font-semibold">Routines ({d.procedures.length})</h2>
        {d.procedures.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Aucune routine pour l&apos;instant.</p> : (
          <ul className="divide-y divide-border">
            {d.procedures.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium">{p.nom} {!p.actif && <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs">suspendue</span>}</p>
                  <p className="text-xs text-muted-foreground">{d.actions[p.action]?.libelle ?? p.action} · {libelleDeclencheur(p.frequence, p.jour)}{p.actif ? ` · prochain passage le ${dt(p.prochainLancementAt)}` : ""}</p>
                  {p.derniereErreur && <p className="text-xs text-rose-700">Dernier passage en échec : {p.derniereErreur}</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => lancer(p.id)} disabled={occupe === p.id} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm"><Zap className="h-4 w-4" /> {occupe === p.id ? "En cours…" : "Lancer maintenant"}</button>
                  {d.peutConfigurer && <button type="button" title={p.actif ? "Suspendre" : "Réactiver"} onClick={async () => { try { await appel("PATCH", { id: p.id, actif: !p.actif }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } }} className="rounded-lg border border-border p-2">{p.actif ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>}
                  {d.peutConfigurer && <button type="button" title="Supprimer" onClick={async () => { if (!(await confirmer(`Supprimer la routine « ${p.nom} » ? Le journal de ses passages est conservé.`, { danger: true, confirmer: "Supprimer" }))) return; try { await appel("DELETE", null, `/api/agents/procedures?id=${p.id}`); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } }} className="rounded-lg border border-border p-2 text-rose-700"><Trash2 className="h-4 w-4" /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="apix-card p-0">
        <h2 className="border-b border-border p-4 font-semibold">Journal des passages</h2>
        {d.journal.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Aucun passage pour l&apos;instant.</p> : (
          <ul className="divide-y divide-border">
            {d.journal.map((j) => (
              <li key={j.id} className="p-4">
                <button type="button" onClick={() => setOuvert(ouvert === j.id ? null : j.id)} className="flex w-full flex-wrap items-baseline justify-between gap-2 text-left">
                  <span className="font-medium">{j.resultat.nom} <span className={`ml-1 text-xs ${j.statut === "ERREUR" ? "text-rose-700" : "text-muted-foreground"}`}>— {j.resultat.resume}</span></span>
                  <span className="text-xs text-muted-foreground">{dt(j.createdAt)} · {nomUtilisateur(j.lanceParId)} · {j.resultat.actions.length} action(s)</span>
                </button>
                {ouvert === j.id && j.resultat.actions.length > 0 && (
                  <ul className="mt-2 space-y-1 rounded-lg bg-muted/40 p-3 text-xs">
                    {j.resultat.actions.map((a, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2"><span><b>{a.client ?? "Cabinet"}</b> — {a.description}</span>{a.lien && (/^https?:/.test(a.lien) ? <a href={a.lien} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">Envoyer</a> : <Link href={a.lien} className="font-semibold text-primary underline">Ouvrir</Link>)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
