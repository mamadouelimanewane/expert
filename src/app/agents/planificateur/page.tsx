"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Play, Route } from "lucide-react";
import { toast } from "@/lib/toast";
import { SelecteurDossier, useDossiers } from "@/components/agents/commun";

type Scenario = { id: "prudent" | "central" | "volontaire"; titre: string; hypotheses: string[]; soldes: { mois: string; solde: number }[]; premierMoisNegatif: string | null; soldeFinal: number };
type Plan = { client: string; clientId: string; reference: string | null; scenarios: Scenario[]; recommandations: string[]; redigeeParIA: boolean; decision: { scenario: string; le: string } | null; runId?: string };
type Ligne = { id: string; client: string; periode: string | null; createdAt: string; decision: { scenario: string } | null };

const COULEURS = { prudent: "#dc2626", central: "#2563eb", volontaire: "#16a34a" } as const;
const f = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

function Graphique({ scenarios }: { scenarios: Scenario[] }) {
  const tous = scenarios.flatMap((s) => s.soldes.map((x) => x.solde));
  if (!tous.length) return null;
  const min = Math.min(0, ...tous), max = Math.max(0, ...tous);
  const L = 560, H = 180, pad = 8;
  const n = scenarios[0].soldes.length;
  const x = (i: number) => pad + (i / Math.max(1, n - 1)) * (L - 2 * pad);
  const y = (v: number) => H - pad - ((v - min) / Math.max(1, max - min)) * (H - 2 * pad);
  return (
    <svg viewBox={`0 0 ${L} ${H + 18}`} className="w-full" role="img" aria-label="Trajectoires de trésorerie des trois scénarios">
      <line x1={pad} x2={L - pad} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.3} strokeDasharray="4 4" />
      {scenarios.map((s) => <polyline key={s.id} fill="none" stroke={COULEURS[s.id]} strokeWidth={2.5} points={s.soldes.map((p, i) => `${x(i)},${y(p.solde)}`).join(" ")} />)}
      {scenarios[0].soldes.map((p, i) => <text key={p.mois} x={x(i)} y={H + 14} fontSize={10} textAnchor="middle" fill="currentColor" opacity={0.6}>{p.mois.slice(2)}</text>)}
    </svg>
  );
}

function Planificateur() {
  const dossiers = useDossiers();
  const params = useSearchParams();
  const [clientId, setClientId] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [historique, setHistorique] = useState<Ligne[]>([]);
  const charger = useCallback(() => { fetch("/api/agents/planificateur").then((r) => r.json()).then((d) => setHistorique(d.runs ?? [])).catch(() => {}); }, []);
  const ouvrir = useCallback(async (id: string) => { const r = await fetch(`/api/agents/planificateur?run=${id}`); const d = await r.json(); if (r.ok) setPlan({ ...d.resultat, runId: d.id }); }, []);
  useEffect(() => { charger(); const run = params.get("run"); if (run) void ouvrir(run); }, [charger, ouvrir, params]);

  const lancer = async () => {
    if (!clientId) { toast.error("Choisissez un dossier."); return; }
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/planificateur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Simulation impossible."); return; }
      setPlan(d); charger();
    } finally { setOccupe(false); }
  };
  const retenir = async (scenario: string) => {
    if (!plan?.runId) return;
    const r = await fetch("/api/agents/planificateur", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: plan.runId, scenario }) });
    const d = await r.json();
    if (!r.ok) { toast.error(d.error ?? "Impossible d'enregistrer le choix."); return; }
    setPlan({ ...plan, decision: d.decision }); toast.success("Scénario retenu : la décision est tracée sur le rapport."); charger();
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Assistants IA</p>
        <h1 className="page-title flex items-center gap-2"><Route className="h-6 w-6" /> Agent planificateur</h1>
        <p className="page-subtitle max-w-3xl">À partir des trois derniers mois d&apos;encaissements et de décaissements, l&apos;agent projette la trésorerie sur six mois selon trois scénarios et propose des actions. Il suggère ; c&apos;est vous qui retenez un scénario.</p>
      </header>
      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <SelecteurDossier dossiers={dossiers} valeur={clientId} onChange={setClientId} />
        <button type="button" disabled={occupe} onClick={lancer} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{occupe ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Simuler la trésorerie</button>
      </section>

      {plan && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div><h2 className="text-lg font-bold">{plan.client}</h2><p className="text-xs text-muted-foreground">Point de départ : {plan.reference ?? "aucune écriture"}</p></div>
          {plan.scenarios.length === 0 ? <p className="text-sm">Pas assez d&apos;écritures de trésorerie pour simuler.</p> : <>
            <Graphique scenarios={plan.scenarios} />
            <div className="grid gap-3 md:grid-cols-3">
              {plan.scenarios.map((s) => (
                <article key={s.id} className="rounded-xl border-2 p-3" style={{ borderColor: plan.decision?.scenario === s.id ? COULEURS[s.id] : "transparent", background: `${COULEURS[s.id]}0d` }}>
                  <h3 className="font-bold" style={{ color: COULEURS[s.id] }}>{s.titre}</h3>
                  <p className="text-sm">Dans six mois : <b>{f(s.soldeFinal)}</b></p>
                  <p className="text-xs">{s.premierMoisNegatif ? `Négative dès ${s.premierMoisNegatif}` : "Reste positive sur la période"}</p>
                  <ul className="mt-2 list-disc pl-4 text-xs text-muted-foreground">{s.hypotheses.map((h) => <li key={h}>{h}</li>)}</ul>
                  {plan.decision?.scenario === s.id
                    ? <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold" style={{ color: COULEURS[s.id] }}><CheckCircle2 size={14} /> Retenu le {new Date(plan.decision.le).toLocaleDateString("fr-FR")}</p>
                    : <button type="button" onClick={() => retenir(s.id)} className="mt-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold">Retenir ce scénario</button>}
                </article>
              ))}
            </div>
          </>}
          <div>
            <h3 className="mb-1 text-sm font-bold">Actions proposées {plan.redigeeParIA ? "(rédigées par l'IA)" : "(calcul direct)"}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">{plan.recommandations.map((r, i) => <li key={i}>{r}</li>)}</ul>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-bold">Simulations récentes</h2>
        {historique.length === 0 ? <p className="text-xs text-muted-foreground">Aucune simulation pour l&apos;instant.</p> : (
          <ul className="divide-y divide-border text-sm">{historique.map((h) => (
            <li key={h.id}><button type="button" onClick={() => ouvrir(h.id)} className="flex w-full justify-between gap-2 py-2 text-left hover:text-primary"><span>{h.client} <span className="text-xs text-muted-foreground">{h.periode ?? ""}</span></span><span className="text-xs text-muted-foreground">{h.decision ? `retenu : ${h.decision.scenario} · ` : ""}{new Date(h.createdAt).toLocaleDateString("fr-FR")}</span></button></li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={null}><Planificateur /></Suspense>;
}
