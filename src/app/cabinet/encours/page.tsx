"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Receipt, AlertTriangle, CheckCircle2, Hourglass } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { AnalyseMission } from "@/lib/production/encours";
import { confirmer } from "@/components/ui/Confirmation";

const fcfa = (n: number | null) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} FCFA`);

export default function EncoursPage() {
  const [d, setD] = useState<{ synthese: { encours: number; tranches: Record<string, number>; missionsEnDepassement: number; heuresAValider: number }; missions: AnalyseMission[] } | null>(null);
  const [facturation, setFacturation] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<"tout" | "encours" | "alertes">("encours");
  const charger = useCallback(() => { fetch("/api/production/encours").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  useEffect(() => { charger(); }, [charger]);

  const facturer = async (m: AnalyseMission) => {
    if (!(await confirmer(`Préparer une facture brouillon de ${fcfa(m.valeurEncours)} HT pour « ${m.titre} » ? Les ${m.heuresEncours} h concernées sortiront de l'encours.`))) return;
    setFacturation(m.missionId);
    try {
      const r = await fetch("/api/production/encours", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ missionId: m.missionId }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Facturation impossible"); return; }
      toast.success(`Facture ${j.numero} préparée en brouillon`); charger();
    } finally { setFacturation(null); }
  };

  if (!d) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Analyse des missions…</div>;
  const s = d.synthese;
  const liste = d.missions.filter((m) => filtre === "tout" || (filtre === "encours" ? m.valeurEncours > 0 : m.alertes.length > 0));
  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">Encours et budgets</h2>
        <p className="page-subtitle">Le travail fait et pas encore facturé, et les missions qui dérapent — tant qu&apos;il est temps d&apos;en parler au client.</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Encours non facturé</div><div className="mt-1 text-xl font-bold">{fcfa(s.encours)}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Dont plus de 60 jours</div><div className="mt-1 text-xl font-bold text-[#B91C1C]">{fcfa((s.tranches["61-90"] ?? 0) + (s.tranches["+90"] ?? 0))}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Missions qui dépassent</div><div className="mt-1 text-xl font-bold text-[#B45309]">{s.missionsEnDepassement}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Heures à faire valider</div><div className="mt-1 text-xl font-bold">{s.heuresAValider} h</div></div>
      </div>
      {s.encours > 0 && (
        <div className="apix-card p-4">
          <div className="text-[11px] font-bold uppercase text-muted-foreground">Ancienneté de l&apos;encours</div>
          <div className="mt-2 flex h-4 overflow-hidden rounded-full bg-muted">
            {([["0-30", "#047857"], ["31-60", "#CA8A04"], ["61-90", "#EA580C"], ["+90", "#B91C1C"]] as const).map(([k, c]) => (s.tranches[k] ? <div key={k} style={{ width: `${(s.tranches[k] / s.encours) * 100}%`, background: c }} title={`${k} jours : ${fcfa(s.tranches[k])}`} /> : null))}
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">{Object.entries(s.tranches).map(([k, v]) => <span key={k}>{k} j : <b className="text-foreground">{fcfa(v)}</b></span>)}</div>
        </div>
      )}
      <div className="flex gap-1.5">
        {([["encours", "À facturer"], ["alertes", "Avec alerte"], ["tout", "Toutes"]] as const).map(([k, l]) => <button key={k} onClick={() => setFiltre(k)} className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", filtre === k ? "bg-primary text-[#FFFFFF]" : "border border-border text-muted-foreground")}>{l}</button>)}
      </div>
      {liste.length === 0 ? (
        <div className="apix-card p-8 text-center text-sm text-muted-foreground"><CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-[#047857]" />{d.missions.length === 0 ? "Aucun temps saisi sur les missions : l'encours se calcule à partir des feuilles de temps." : "Rien à signaler dans cette vue."}</div>
      ) : (
        <div className="space-y-3">
          {liste.map((m) => (
            <div key={m.missionId} className="apix-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/missions/${m.missionId}`} className="font-bold hover:underline">{m.titre}</Link>
                  <div className="text-xs text-muted-foreground">{m.client} · {m.heures} h passées{m.heuresBudget ? ` sur ${m.heuresBudget} h prévues` : ""} · {m.heuresFacturees} h facturées</div>
                </div>
                <div className="flex items-center gap-3">
                  {m.valeurEncours > 0 && <div className="text-right"><div className="text-[11px] text-muted-foreground">À facturer</div><div className="font-bold tabular-nums">{fcfa(m.valeurEncours)}</div></div>}
                  {m.marge !== null && <div className="text-right"><div className="text-[11px] text-muted-foreground">Marge</div><div className={cn("font-bold tabular-nums", m.marge < 0 ? "text-[#B91C1C]" : "text-[#047857]")}>{fcfa(m.marge)}</div></div>}
                  {m.valeurEncours > 0 && <button disabled={facturation === m.missionId} onClick={() => facturer(m)} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">{facturation === m.missionId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}Facturer</button>}
                </div>
              </div>
              {m.consommation !== null && (
                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-muted-foreground"><span>Budget consommé {m.consommation} %</span>{m.avancementTemps !== null && <span>Temps écoulé {m.avancementTemps} %</span>}</div>
                  <div className="relative mt-1 h-2 rounded-full bg-muted">
                    <div className={cn("h-2 rounded-full", m.consommation > 100 ? "bg-[#B91C1C]" : m.avancementTemps !== null && m.consommation - m.avancementTemps > 15 ? "bg-[#EA580C]" : "bg-primary")} style={{ width: `${Math.min(100, m.consommation)}%` }} />
                    {m.avancementTemps !== null && <div className="absolute top-[-3px] h-[14px] w-0.5 bg-foreground" style={{ left: `${m.avancementTemps}%` }} title="Temps écoulé" />}
                  </div>
                </div>
              )}
              {m.alertes.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {m.alertes.map((a, i) => <li key={i} className={cn("flex items-start gap-1.5 text-xs", a.niveau === "ROUGE" ? "text-[#B91C1C]" : "text-[#B45309]")}>{a.niveau === "ROUGE" ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Hourglass className="mt-0.5 h-3.5 w-3.5 shrink-0" />}{a.texte}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Valorisation : heures validées ou soumises non facturées, au taux horaire de la mission ; au forfait, prorata des heures sur le budget. La marge utilise le coût horaire renseigné sur chaque collaborateur.</p>
    </div>
  );
}
