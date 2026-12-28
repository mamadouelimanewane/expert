"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarClock, LineChart, Loader2, Play, Users } from "lucide-react";
import { toast } from "@/lib/toast";
import { BadgeVerification, BoutonEcouter, ListeConstats, Note, SelecteurDossier, useDossiers, type ConstatAff, type Verif } from "@/components/agents/commun";

type Fait = { id: string; libelle: string; valeur: number; unite: string };
type Rapport = { client: string; clientId: string; reference: string | null; faits: Fait[]; constats: ConstatAff[]; serie: { mois: string; ventes: number; charges: number; tresorerieFin: number }[]; note: string; redigeeParIA: boolean; verification: Verif; avertissement?: string; runId?: string };
type Portefeuille = { dossiers: { clientId: string; client: string; reference: string | null; alertes: number; attentions: number; constats: ConstatAff[] }[]; synthese: { total: number; avecAlerte: number; aSurveiller: number } };
type Ligne = { id: string; type: string; client: string; periode: string | null; statut: string; createdAt: string; constats: number };

const fmt = (f: Fait) => f.unite === "FCFA" ? `${f.valeur.toLocaleString("fr-FR")} FCFA` : f.unite === "%" ? `${f.valeur.toLocaleString("fr-FR")} %` : f.unite === "jours" ? `${f.valeur} jours` : String(f.valeur);

function Courbe({ serie }: { serie: Rapport["serie"] }) {
  if (serie.length < 2) return null;
  const max = Math.max(1, ...serie.map((x) => Math.max(x.ventes, x.charges)));
  return (
    <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Chiffre d'affaires et charges par mois">
      {serie.map((x) => (
        <div key={x.mois} className="flex flex-1 flex-col items-center gap-1">
          <div className="flex h-24 w-full items-end justify-center gap-0.5">
            <span className="w-1/2 rounded-t bg-emerald-600" style={{ height: `${Math.max(2, (x.ventes / max) * 100)}%` }} title={`Ventes ${x.mois} : ${x.ventes.toLocaleString("fr-FR")} FCFA`} />
            <span className="w-1/2 rounded-t bg-rose-400" style={{ height: `${Math.max(2, (x.charges / max) * 100)}%` }} title={`Charges ${x.mois} : ${x.charges.toLocaleString("fr-FR")} FCFA`} />
          </div>
          <span className="text-[10px] text-muted-foreground">{x.mois.slice(2)}</span>
        </div>
      ))}
    </div>
  );
}

function Analyste() {
  const dossiers = useDossiers();
  const params = useSearchParams();
  const [clientId, setClientId] = useState("");
  const [redaction, setRedaction] = useState(true);
  const [occupe, setOccupe] = useState<"" | "dossier" | "portefeuille">("");
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [portefeuille, setPortefeuille] = useState<Portefeuille | null>(null);
  const [historique, setHistorique] = useState<Ligne[]>([]);

  const charger = useCallback(() => { fetch("/api/agents/analyste").then((r) => r.json()).then((d) => setHistorique(d.runs ?? [])).catch(() => {}); }, []);
  const ouvrir = useCallback(async (id: string) => {
    const r = await fetch(`/api/agents/analyste?run=${id}`); const d = await r.json();
    if (!r.ok) { toast.error(d.error ?? "Rapport introuvable."); return; }
    if (d.type === "ANALYSTE_PORTEFEUILLE") { setPortefeuille(d.resultat); setRapport(null); } else { setRapport({ ...d.resultat, runId: d.id }); setPortefeuille(null); }
  }, []);
  useEffect(() => { charger(); const run = params.get("run"); if (run) void ouvrir(run); }, [charger, ouvrir, params]);

  const lancer = async (mode: "dossier" | "portefeuille") => {
    if (mode === "dossier" && !clientId) { toast.error("Choisissez un dossier."); return; }
    setOccupe(mode);
    try {
      const r = await fetch("/api/agents/analyste", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mode === "portefeuille" ? { portefeuille: true } : { clientId, redaction }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Analyse impossible."); return; }
      if (mode === "portefeuille") { setPortefeuille(d); setRapport(null); } else { setRapport(d); setPortefeuille(null); }
      charger();
    } finally { setOccupe(""); }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Assistants IA</p>
        <h1 className="page-title flex items-center gap-2"><LineChart className="h-6 w-6" /> Agent analyste</h1>
        <p className="page-subtitle max-w-3xl">L&apos;agent calcule les chiffres du dossier à partir des écritures validées, relève les points d&apos;attention, puis rédige une note. Un second contrôle vérifie que chaque chiffre de la note se retrouve dans les écritures. L&apos;agent ne modifie rien.</p>
      </header>

      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <SelecteurDossier dossiers={dossiers} valeur={clientId} onChange={setClientId} />
        <label className="flex items-center gap-2 pb-2 text-xs"><input type="checkbox" checked={redaction} onChange={(e) => setRedaction(e.target.checked)} /> Rédiger la note avec l&apos;IA (consomme des crédits)</label>
        <button type="button" disabled={!!occupe} onClick={() => lancer("dossier")} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">
          {occupe === "dossier" ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Analyser le dossier
        </button>
        <button type="button" disabled={!!occupe} onClick={() => lancer("portefeuille")} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60">
          {occupe === "portefeuille" ? <Loader2 size={15} className="animate-spin" /> : <Users size={15} />} Tout le portefeuille (sans IA)
        </button>
        <Link href="/agents/missions" className="ml-auto inline-flex items-center gap-1.5 pb-2 text-xs font-bold text-primary"><CalendarClock size={14} /> Planifier chaque semaine ou chaque mois</Link>
      </section>

      {rapport && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{rapport.client}</h2>
              <p className="text-xs text-muted-foreground">{rapport.reference ? `Mois de référence : ${rapport.reference}` : "Aucune écriture validée"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <BadgeVerification verification={rapport.verification} redigeeParIA={rapport.redigeeParIA} />
              <BoutonEcouter texte={rapport.note} />
            </div>
          </div>
          {rapport.avertissement && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{rapport.avertissement}</p>}
          <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-xl border border-border p-4"><Note texte={rapport.note} /></div>
            <div className="space-y-3">
              <Courbe serie={rapport.serie} />
              <p className="flex gap-3 text-[10px] text-muted-foreground"><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-emerald-600" />Chiffre d&apos;affaires</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-rose-400" />Charges</span></p>
              <details className="rounded-xl border border-border p-3 text-xs">
                <summary className="cursor-pointer font-bold">Faits calculés ({rapport.faits.length}) — les sources de la note</summary>
                <table className="mt-2 w-full"><tbody>{rapport.faits.map((f) => <tr key={f.id} className="border-t border-border/60"><td className="py-1 pr-2 font-mono text-primary">{f.id}</td><td className="py-1 pr-2">{f.libelle}</td><td className="py-1 text-right tabular-nums">{fmt(f)}</td></tr>)}</tbody></table>
              </details>
            </div>
          </div>
          <h3 className="text-sm font-bold">Points relevés</h3>
          <ListeConstats constats={rapport.constats} />
        </section>
      )}

      {portefeuille && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h2 className="text-lg font-bold">Portefeuille : {portefeuille.synthese.total} dossier(s)</h2>
          <p className="text-sm text-muted-foreground">{portefeuille.synthese.avecAlerte} avec alerte · {portefeuille.synthese.aSurveiller} à surveiller · calcul direct depuis les écritures, sans IA.</p>
          <ul className="space-y-2">
            {portefeuille.dossiers.map((d) => (
              <li key={d.clientId} className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{d.client} <span className="text-xs font-normal text-muted-foreground">{d.reference ?? "sans écriture"}</span></p>
                  <div className="flex items-center gap-2 text-xs">
                    {d.alertes > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-800">{d.alertes} alerte(s)</span>}
                    {d.attentions > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">{d.attentions} à surveiller</span>}
                    <button type="button" onClick={() => { setClientId(d.clientId); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="font-bold text-primary">Analyser en détail</button>
                  </div>
                </div>
                {d.constats.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{d.constats.map((c) => c.titre).join(" · ")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-bold">Rapports récents</h2>
        {historique.length === 0 ? <p className="text-xs text-muted-foreground">Aucun rapport pour l&apos;instant.</p> : (
          <ul className="divide-y divide-border text-sm">
            {historique.map((h) => (
              <li key={h.id}><button type="button" onClick={() => ouvrir(h.id)} className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left hover:text-primary">
                <span>{h.type === "ANALYSTE_PORTEFEUILLE" ? "Portefeuille" : h.client} <span className="text-xs text-muted-foreground">{h.periode ?? ""}</span></span>
                <span className="text-xs text-muted-foreground">{h.statut === "A_VERIFIER" ? "⚠ à vérifier · " : ""}{new Date(h.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
              </button></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={null}><Analyste /></Suspense>;
}
