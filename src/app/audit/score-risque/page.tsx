"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Radar, Upload } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Benford, EcritureScoree } from "@/lib/audit/score-ecritures";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Score de risque de 100 % des écritures : toutes les écritures sont notées,
// la carte de chaleur montre où se concentre le risque, la liste oriente les
// tests de détail. Le score trie ; il ne conclut pas.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Ligne = { cycle: string; "0-19": number; "20-39": number; "40-59": number; "60+": number; montantRisque: number };
type Resultat = { source: string; total: number; montantTotal: number; aRisque: number; montantARisque: number; carte: Ligne[]; ecritures: EcritureScoree[]; benford?: Benford };

const CONFORMITE: Record<string, [string, string]> = { CONFORME: ["Conforme", "text-emerald-700"], ACCEPTABLE: ["Acceptable", "text-emerald-700"], MARGINALE: ["Marginale", "text-amber-700"], NON_CONFORME: ["Non conforme", "text-rose-700"], INSUFFISANT: ["Population trop petite (moins de 300 écritures)", "text-muted-foreground"] };

const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const TRANCHES = ["0-19", "20-39", "40-59", "60+"] as const;
const couleur = (t: (typeof TRANCHES)[number], n: number) => !n ? "bg-muted/40 text-muted-foreground" : t === "60+" ? "bg-red-500/80 text-[#FFFFFF]" : t === "40-59" ? "bg-orange-400/80 text-[#FFFFFF]" : t === "20-39" ? "bg-amber-200 text-[#3B2F00]" : "bg-emerald-100 text-[#064E3B]";

export default function ScoreRisquePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(String(new Date().getFullYear()));
  const [seuil, setSeuil] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [res, setRes] = useState<Resultat | null>(null);
  const [filtreCycle, setFiltreCycle] = useState("");
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const lancer = async () => {
    setOccupe(true);
    try {
      const csv = fichier ? await fichier.text() : undefined;
      const r = await fetch("/api/audit/score-risque", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, exercice, seuil: Number(seuil) || 0, csv }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec du calcul.");
      setRes(d); setFiltreCycle("");
      toast.success(`${d.total} écritures notées`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  const liste = useMemo(() => (res?.ecritures ?? []).filter((e) => !filtreCycle || e.cycle === filtreCycle), [res, filtreCycle]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Radar className="h-6 w-6" /> Score de risque des écritures</h1>
        <p className="page-subtitle">Toutes les écritures de l&apos;exercice sont notées selon des indicateurs explicables. Concentrez vos tests de détail là où le risque se trouve.</p>
      </div>

      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br />
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} disabled={!!fichier} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">
            {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
          </select>
        </label>
        <label className="text-sm">Exercice<br /><input value={exercice} onChange={(e) => setExercice(e.target.value)} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
        <label className="text-sm">Seuil de signification (FCFA)<br /><input value={seuil} onChange={(e) => setSeuil(e.target.value.replace(/\D/g, ""))} placeholder="facultatif" className="mt-1 w-40 rounded-lg border bg-background px-3 py-2" /></label>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <Upload className="h-4 w-4" /> {fichier ? fichier.name : "Ou importer un FEC / CSV"}
          <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        </label>
        {fichier && <button className="text-xs underline" onClick={() => setFichier(null)}>Retirer le fichier</button>}
        <button onClick={lancer} disabled={occupe || (!clientId && !fichier)} className="apix-btn-primary flex items-center gap-2">
          {occupe && <Loader2 className="h-4 w-4 animate-spin" />} Noter toutes les écritures
        </button>
      </div>

      {res && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            {[["Écritures notées", f(res.total)], ["Montant couvert", `${f(res.montantTotal)} FCFA`], ["Écritures à risque (≥ 40)", f(res.aRisque)], ["Montant à risque", `${f(res.montantARisque)} FCFA`]].map(([l, v]) => (
              <div key={l} className="apix-card p-4"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-xl font-bold">{v}</div></div>
            ))}
          </div>

          {res.benford && (
            <div className="apix-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">Loi de Benford (premier chiffre)</h2>
                <span className={`text-sm font-semibold ${CONFORMITE[res.benford.conformite]?.[1] ?? ""}`}>{CONFORMITE[res.benford.conformite]?.[0] ?? res.benford.conformite}{res.benford.conformite !== "INSUFFISANT" ? ` · écart moyen ${(res.benford.ecartMoyen * 100).toFixed(2)} %` : ""}</span>
              </div>
              <p className="text-xs text-muted-foreground">Fréquence observée du premier chiffre des montants, comparée à la loi de Benford (seuils de Nigrini). Un écart oriente les tests ; il ne prouve pas une fraude.</p>
              <div className="mt-3 grid grid-cols-9 items-end gap-2" style={{ height: 120 }}>
                {res.benford.repartition.map((r) => {
                  const max = Math.max(...res.benford!.repartition.flatMap((x) => [x.observe, x.attendu]), 0.01);
                  const exces = res.benford!.enExces.includes(r.chiffre);
                  return (
                    <div key={r.chiffre} className="flex h-full flex-col items-center justify-end gap-1" title={`${r.chiffre} : observé ${(r.observe * 100).toFixed(1)} %, attendu ${(r.attendu * 100).toFixed(1)} %`}>
                      <div className="relative w-full flex-1">
                        <div className={`absolute bottom-0 left-1/2 w-3/5 -translate-x-1/2 rounded-t ${exces ? "bg-rose-500" : "bg-primary/70"}`} style={{ height: `${(r.observe / max) * 100}%` }} />
                        <div className="absolute left-0 right-0 border-t-2 border-dashed border-foreground/50" style={{ bottom: `${(r.attendu / max) * 100}%` }} />
                      </div>
                      <span className="text-xs font-medium">{r.chiffre}</span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Barres : fréquence observée ({res.benford.effectif.toLocaleString("fr-FR")} montants). Trait pointillé : fréquence attendue.{res.benford.enExces.length ? ` Chiffres en excès : ${res.benford.enExces.join(", ")}.` : ""}</p>
            </div>
          )}

          <div className="apix-card p-5">
            <h2 className="text-lg font-semibold">Carte de chaleur par cycle</h2>
            <p className="text-xs text-muted-foreground">Nombre d&apos;écritures par tranche de score. Cliquez sur un cycle pour filtrer la liste.</p>
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th>Cycle</th>{TRANCHES.map((t) => <th key={t} className="text-center">{t}</th>)}<th className="text-right">Montant à risque</th></tr></thead>
              <tbody>
                {res.carte.map((l) => (
                  <tr key={l.cycle} className={cn("cursor-pointer border-t", filtreCycle === l.cycle && "bg-muted/50")} onClick={() => setFiltreCycle(filtreCycle === l.cycle ? "" : l.cycle)}>
                    <td className="py-2 font-medium">{l.cycle}</td>
                    {TRANCHES.map((t) => <td key={t} className="p-1"><div className={cn("rounded py-1 text-center", couleur(t, l[t]))}>{l[t]}</div></td>)}
                    <td className="py-2 text-right">{f(l.montantRisque)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="apix-card p-5">
            <h2 className="text-lg font-semibold">Écritures les plus risquées {filtreCycle && `— ${filtreCycle}`}</h2>
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th>Score</th><th>Date</th><th>Écriture</th><th>Comptes</th><th className="text-right">Montant</th><th>Indicateurs / assertions</th></tr></thead>
              <tbody>
                {liste.slice(0, 150).map((e) => (
                  <tr key={e.id} className="border-t align-top">
                    <td className="py-2"><span className={cn("rounded px-2 py-0.5 text-xs font-bold", e.score >= 60 ? "bg-red-500 text-[#FFFFFF]" : e.score >= 40 ? "bg-orange-400 text-[#FFFFFF]" : "bg-muted")}>{e.score}</span></td>
                    <td className="py-2 whitespace-nowrap">{e.date}</td>
                    <td className="py-2">{e.libelle || "—"}</td>
                    <td className="py-2 whitespace-nowrap">{e.debitCompte} / {e.creditCompte}</td>
                    <td className="py-2 text-right">{f(e.montant)}</td>
                    <td className="py-2 text-xs">{e.indicateurs.map((i) => i.libelle).join(" · ") || "—"}{e.assertions.length > 0 && <div className="text-muted-foreground">Assertions : {e.assertions.join(", ")}</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
