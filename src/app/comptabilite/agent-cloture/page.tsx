"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Circle, Info, Loader2, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { EcritureProposee } from "@/lib/agents/cloture";
import type { ResultatAgentCloture } from "@/lib/agents/cloture-serveur";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Agent de clôture mensuelle : il passe le dossier en revue, liste ce qui
// bloque et propose les écritures de fin de mois. Le collaborateur coche
// celles qu'il retient ; elles arrivent en brouillon, à valider comme les autres.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const moisPrecedent = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const TYPES: Record<EcritureProposee["type"], string> = { CHARGE_A_PAYER: "Charge à payer", PRODUIT_A_RECEVOIR: "Produit à recevoir", DOTATION: "Dotation" };

export default function AgentCloturePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [periode, setPeriode] = useState(moisPrecedent());
  const [res, setRes] = useState<ResultatAgentCloture | null>(null);
  const [dateRun, setDateRun] = useState<string | null>(null);
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const [occupe, setOccupe] = useState<string | null>(null);

  useEffect(() => {
    // Lien depuis la clôture en continu : ?clientId=…&periode=AAAA-MM
    const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const demande = q?.get("clientId") ?? "";
    const periodeDemandee = q?.get("periode") ?? "";
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(periodeDemandee)) setPeriode(periodeDemandee);
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (demande && l.some((c) => c.id === demande)) setClientId(demande); else if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const charger = useCallback(() => {
    if (!clientId || !periode) return;
    fetch(`/api/agents/cloture?clientId=${clientId}&periode=${periode}`).then((r) => r.json()).then((d) => {
      const r = d.dernier?.resultat as ResultatAgentCloture | undefined;
      setRes(r ?? null); setDateRun(d.dernier?.createdAt ?? null);
      setChoix(new Set((r?.propositions ?? []).map((_, i) => i)));
    }).catch(() => {});
  }, [clientId, periode]);
  useEffect(() => { charger(); }, [charger]);

  const lancer = async (synthese: boolean) => {
    setOccupe(synthese ? "ia" : "agent");
    try {
      const r = await fetch("/api/agents/cloture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lancer", clientId, periode, synthese }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec de l'agent.");
      setRes(d.resultat); setDateRun(new Date().toISOString());
      setChoix(new Set((d.resultat.propositions as EcritureProposee[]).map((_, i) => i)));
      toast.success("Revue de clôture terminée");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const appliquer = async () => {
    if (!res) return;
    const propositions = res.propositions.filter((_, i) => choix.has(i));
    if (!propositions.length) { toast.info("Cochez au moins une écriture."); return; }
    setOccupe("appliquer");
    try {
      const r = await fetch("/api/agents/cloture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "appliquer", clientId, periode, propositions }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success(`${d.creees} écriture(s) créée(s) en brouillon, à valider dans la revue des imputations`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Bot className="h-6 w-6" /> Agent de clôture mensuelle</h1>
        <p className="page-subtitle">L&apos;agent passe le dossier en revue, liste ce qui bloque, repère les écarts du mois et propose les écritures de fin de mois. Rien n&apos;est comptabilisé sans votre accord.</p>
      </div>

      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br />
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[240px] rounded-lg border bg-background px-3 py-2">
            {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
          </select>
        </label>
        <label className="text-sm">Mois<br />
          <input type="month" value={periode} onChange={(e) => setPeriode(e.target.value)} className="mt-1 rounded-lg border bg-background px-3 py-2" />
        </label>
        <button onClick={() => lancer(false)} disabled={!clientId || !!occupe} className="apix-btn-primary flex items-center gap-2">
          {occupe === "agent" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />} Lancer l&apos;agent
        </button>
        <button onClick={() => lancer(true)} disabled={!clientId || !!occupe} className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
          {occupe === "ia" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Avec synthèse IA
        </button>
        {dateRun && <span className="text-xs text-muted-foreground">Dernier passage : {new Date(dateRun).toLocaleString("fr-FR")}</span>}
      </div>

      {!res && <p className="text-sm text-muted-foreground">Aucun passage de l&apos;agent pour ce dossier et ce mois. Lancez-le.</p>}

      {res && (
        <>
          <div className="apix-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Avancement de la clôture — {res.periode}</h2>
              <span className="text-2xl font-bold">{res.avancement} %</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${res.avancement}%` }} /></div>
            {res.synthese && <p className="mt-4 whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">{res.synthese}</p>}
            <ul className="mt-4 divide-y">
              {res.controles.map((c) => (
                <li key={c.id} className="flex items-start gap-3 py-2 text-sm">
                  {c.etat === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-500" /> : c.etat === "info" ? <Info className="mt-0.5 h-4 w-4 text-sky-500" /> : <Circle className="mt-0.5 h-4 w-4 text-amber-500" />}
                  <div className="flex-1"><b>{c.libelle}</b> — {c.detail}</div>
                  {c.lien && c.etat !== "ok" && <Link href={c.lien} className="text-xs underline">Ouvrir</Link>}
                </li>
              ))}
            </ul>
          </div>

          <div className="apix-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Écritures de fin de mois proposées</h2>
              {res.propositions.length > 0 && (
                <button onClick={appliquer} disabled={!!occupe} className="apix-btn-primary flex items-center gap-2 text-sm">
                  {occupe === "appliquer" && <Loader2 className="h-4 w-4 animate-spin" />} Créer en brouillon ({choix.size})
                </button>
              )}
            </div>
            {res.propositions.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Aucune régularisation détectée.</p> : (
              <table className="mt-3 w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th /><th>Type</th><th>Écriture</th><th>Débit</th><th>Crédit</th><th className="text-right">Montant</th></tr></thead>
                <tbody>
                  {res.propositions.map((p, i) => (
                    <tr key={i} className="border-t align-top">
                      <td className="py-2 pr-2"><input type="checkbox" checked={choix.has(i)} onChange={() => setChoix((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })} /></td>
                      <td className="py-2 pr-2 whitespace-nowrap">{TYPES[p.type]}</td>
                      <td className="py-2 pr-2">{p.libelle}<div className="text-xs text-muted-foreground">{p.justification}</div></td>
                      <td className="py-2 pr-2">{p.debitCompte}</td>
                      <td className="py-2 pr-2">{p.creditCompte}</td>
                      <td className="py-2 text-right font-medium">{f(p.montant)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="apix-card p-5">
            <h2 className="text-lg font-semibold">Écarts du mois à expliquer</h2>
            <p className="text-xs text-muted-foreground">Comparés à la moyenne des 6 mois précédents (écart ≥ 30 % et ≥ 100 000 FCFA).</p>
            {res.ecarts.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Aucun écart significatif.</p> : (
              <table className="mt-3 w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th>Compte</th><th className="text-right">Mois</th><th className="text-right">Moyenne</th><th className="text-right">Écart</th></tr></thead>
                <tbody>
                  {res.ecarts.map((e) => (
                    <tr key={e.compte} className="border-t">
                      <td className="py-2">{e.compte} — {e.intitule}</td>
                      <td className="py-2 text-right">{f(e.mois)}</td>
                      <td className="py-2 text-right">{f(e.moyenne)}</td>
                      <td className={cn("py-2 text-right font-medium", e.ecartPct > 0 ? "text-amber-600" : "text-sky-600")}>
                        <span className="inline-flex items-center gap-1">{e.ecartPct > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{e.ecartPct > 0 ? "+" : ""}{e.ecartPct} %</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
