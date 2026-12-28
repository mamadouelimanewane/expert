"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Save, Trash2, AlertTriangle, CheckCircle2, Download, PieChart } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Plan, Section } from "@/lib/analytique/moteur";
import { confirmer } from "@/components/ui/Confirmation";

type Resultat = {
  principales: (Section & { directes: number; reparties: number; primaire: number; recu: number; total: number; produits: number; resultat: number; coutUnite: number | null })[];
  auxiliaires: (Section & { directes: number; reparties: number; primaire: number; recu: number; cede: number; produits: number })[];
  nonAffectes: { numero: string; intitule: string; montant: number; nature: string }[];
  nonIncorporees: { numero: string; intitule: string; montant: number }[];
  converge: boolean;
  concordance: { totalCharges: number; incorporees: number; nonIncorporees: number; nonAffectees: number; ecart: number; totalProduits: number; resultatGeneral: number; resultatAnalytique: number };
};
type Donnees = { client: string; plan: Plan; enregistre: boolean; activite: string; unites: Record<string, Record<string, number>>; erreurs: string[]; balances: string[]; periode: string | null; resultat: Resultat | null };

const fcfa = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")}`);
const champ = "rounded-md border border-border bg-card px-2 py-1.5 text-sm text-foreground";

export default function AnalytiquePage() {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [d, setD] = useState<Donnees | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [onglet, setOnglet] = useState<"resultat" | "plan">("resultat");
  const [periode, setPeriode] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => { fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((x) => setClients((x.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {}); }, []);
  const charger = useCallback((modele?: string, per?: string | null) => {
    if (!clientId) return;
    const q = new URLSearchParams(); if (modele) q.set("modele", modele); if (per) q.set("periode", per);
    fetch(`/api/analytique/${clientId}?${q}`).then((r) => r.json()).then((j: Donnees) => { setD(j); setPlan(j.plan); setPeriode(j.periode); if (modele) setOnglet("plan"); }).catch(() => {});
  }, [clientId]);
  useEffect(() => { setD(null); charger(); }, [charger]);

  const enregistrer = async () => {
    if (!plan || !d) return;
    setEnvoi(true);
    try {
      const r = await fetch(`/api/analytique/${clientId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...plan, activite: d.activite, unites: d.unites }) });
      const j = await r.json();
      if (!r.ok) { toast.error([j.error, ...(j.erreurs ?? [])].join(" ")); return; }
      toast.success("Plan analytique enregistré"); charger(undefined, periode); setOnglet("resultat");
    } finally { setEnvoi(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">Comptabilité analytique</h2>
        <p className="page-subtitle">Sections homogènes, clés de répartition et prestations réciproques, calculées sur la balance du client : coût des unités d&apos;œuvre et résultat par activité, en concordance avec la comptabilité générale.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select className={cn(champ, "min-w-[260px]")} value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">Choisir un client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        {d && d.balances.length > 0 && <select className={champ} value={periode ?? ""} onChange={(e) => { setPeriode(e.target.value); charger(undefined, e.target.value); }}>{d.balances.map((b) => <option key={b} value={b}>Balance {b}</option>)}</select>}
      </div>
      {!clientId ? <div className="apix-card p-10 text-center text-sm text-muted-foreground"><PieChart className="mx-auto mb-2 h-8 w-8" />Choisissez un client pour concevoir ou consulter son analytique.</div> : !d || !plan ? <Loader2 className="h-5 w-5 animate-spin" /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 border-b border-border">
              {([["resultat", "Résultats"], ["plan", "Plan analytique"]] as const).map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={cn("px-3 py-2 text-sm font-semibold border-b-2", onglet === k ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{l}</button>)}
            </div>
            {!d.enregistre && <span className="text-xs text-[#B45309]">Plan proposé (modèle {d.activite.toLowerCase()}) — adaptez-le puis enregistrez-le.</span>}
          </div>
          {onglet === "resultat" ? <Resultats d={d} /> : <EditeurPlan plan={plan} setPlan={setPlan} d={d} setD={setD} periode={periode} charger={charger} enregistrer={enregistrer} envoi={envoi} />}
        </>
      )}
    </div>
  );
}

function Resultats({ d }: { d: Donnees }) {
  const r = d.resultat;
  if (!d.balances.length) return <div className="apix-card p-8 text-center text-sm text-muted-foreground">Aucune balance importée pour ce client : importez-en une (Comptabilité, balance) pour calculer l&apos;analytique.</div>;
  if (d.erreurs.length) return <div className="apix-card p-5 text-sm"><p className="font-semibold text-[#B91C1C]">Le plan doit être corrigé avant le calcul :</p><ul className="mt-2 list-disc pl-5">{d.erreurs.map((e) => <li key={e}>{e}</li>)}</ul></div>;
  if (!r) return <div className="apix-card p-8 text-center text-sm text-muted-foreground">Pas de résultat pour cette période.</div>;
  const c = r.concordance;
  const exporter = () => {
    const l = [["Section", "Charges directes", "Charges réparties", "Auxiliaires reçues", "Coût total", "Produits", "Résultat", "Unité d'œuvre", "Nombre", "Coût de l'unité"], ...r.principales.map((s) => [s.nom, s.directes, s.reparties, s.recu, s.total, s.produits, s.resultat, s.uniteOeuvre ?? "", s.nbUnites ?? "", s.coutUnite ?? ""].map((x) => (typeof x === "number" ? Math.round(x) : x)))];
    const url = URL.createObjectURL(new Blob(["\ufeff", l.map((x) => x.join(";")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `analytique-${d.periode}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Charges de la période", c.totalCharges], ["Incorporées à l'analytique", c.incorporees], ["Résultat comptable", c.resultatGeneral], ["Résultat analytique", c.resultatAnalytique]].map(([k, v]) => (
          <div key={k as string} className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className={cn("mt-1 text-lg font-bold tabular-nums", (v as number) < 0 && "text-[#B91C1C]")}>{fcfa(v as number)} FCFA</div></div>
        ))}
      </div>
      <div className={cn("flex items-start gap-2 rounded-lg p-3 text-sm", c.ecart === 0 && c.nonAffectees === 0 ? "bg-emerald-50 text-[#065F46]" : "bg-amber-50 text-[#78350F]")}>
        {c.ecart === 0 && c.nonAffectees === 0 ? <CheckCircle2 className="mt-0.5 h-4 w-4" /> : <AlertTriangle className="mt-0.5 h-4 w-4" />}
        <span>Concordance : charges {fcfa(c.totalCharges)} = incorporées {fcfa(c.incorporees)} + non incorporables {fcfa(c.nonIncorporees)} + non affectées {fcfa(c.nonAffectees)}{c.ecart ? ` + écart ${fcfa(c.ecart)}` : ""}. Résultat analytique = résultat comptable + charges non incorporées et non affectées.{!r.converge && " Attention : les prestations réciproques ne convergent pas — vérifiez les cessions."}</span>
      </div>
      <div className="apix-card overflow-x-auto">
        <div className="flex items-center justify-between p-3"><h3 className="font-bold">Résultat par section principale (FCFA)</h3><button onClick={exporter} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold"><Download className="h-3.5 w-3.5" />CSV</button></div>
        <table className="w-full text-sm">
          <thead className="text-right text-[11px] uppercase text-muted-foreground"><tr><th className="p-2 text-left">Section</th><th>Directes</th><th>Réparties</th><th>Auxiliaires</th><th>Coût total</th><th>Produits</th><th>Résultat</th><th className="p-2">Coût de l&apos;unité</th></tr></thead>
          <tbody>
            {r.principales.map((s) => (
              <tr key={s.code} className="border-t border-border text-right tabular-nums">
                <td className="p-2 text-left font-semibold">{s.nom}</td><td>{fcfa(s.directes)}</td><td>{fcfa(s.reparties)}</td><td>{fcfa(s.recu)}</td><td className="font-semibold">{fcfa(s.total)}</td><td>{fcfa(s.produits)}</td>
                <td className={cn("font-semibold", s.resultat < 0 ? "text-[#B91C1C]" : "text-[#047857]")}>{fcfa(s.resultat)}</td>
                <td className="p-2">{s.coutUnite != null ? `${fcfa(s.coutUnite)} / ${s.uniteOeuvre ?? "unité"}` : s.uniteOeuvre ? <span className="text-xs text-muted-foreground">nombre d&apos;unités à saisir</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.auxiliaires.length > 0 && (
        <div className="apix-card p-4 text-sm">
          <h3 className="font-bold">Sections auxiliaires</h3>
          <ul className="mt-2 space-y-1">{r.auxiliaires.map((a) => <li key={a.code} className="flex justify-between"><span>{a.nom}</span><span className="tabular-nums text-muted-foreground">primaire {fcfa(a.primaire)} · reçu {fcfa(a.recu)} · cédé {fcfa(a.cede)}</span></li>)}</ul>
        </div>
      )}
      {r.nonAffectes.length > 0 && (
        <div className="apix-card p-4 text-sm">
          <h3 className="font-bold text-[#B45309]">Comptes sans règle d&apos;affectation ({r.nonAffectes.length})</h3>
          <p className="text-xs text-muted-foreground">Ajoutez une règle dans le plan pour les ventiler, ou déclarez-les non incorporables.</p>
          <ul className="mt-2 space-y-1">{r.nonAffectes.slice(0, 50).map((n) => <li key={n.numero} className="flex justify-between"><span><b className="font-mono">{n.numero}</b> {n.intitule}</span><span className="tabular-nums">{fcfa(n.montant)}</span></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function EditeurPlan({ plan, setPlan, d, setD, periode, charger, enregistrer, envoi }: { plan: Plan; setPlan: (p: Plan) => void; d: Donnees; setD: (d: Donnees) => void; periode: string | null; charger: (m?: string, p?: string | null) => void; enregistrer: () => void; envoi: boolean }) {
  const codes = plan.sections.map((s) => s.code);
  const maj = (p: Partial<Plan>) => setPlan({ ...plan, ...p });
  const pct = (r: Record<string, number>) => Math.round(Object.values(r).reduce((s, v) => s + v, 0) * 100) / 100;
  const unitesPeriode = periode ? d.unites[periode] ?? {} : {};
  return (
    <div className="space-y-4">
      <div className="apix-card flex flex-wrap items-center gap-2 p-3 text-sm">
        <span className="text-muted-foreground">Partir d&apos;un modèle :</span>
        {(["INDUSTRIE", "COMMERCE", "SERVICES"] as const).map((m) => <button key={m} onClick={async () => { if ((await confirmer("Remplacer le plan affiché par ce modèle ?"))) charger(m, periode); }} className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold">{m === "INDUSTRIE" ? "Industrie" : m === "COMMERCE" ? "Commerce" : "Services"}</button>)}
        <button disabled={envoi} onClick={enregistrer} className="apix-btn-primary ml-auto inline-flex items-center gap-2 disabled:opacity-50"><Save className="h-4 w-4" />Enregistrer le plan</button>
      </div>

      <div className="apix-card p-4">
        <h3 className="font-bold">Sections</h3>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th>Code</th><th>Nom</th><th>Type</th><th>Unité d&apos;œuvre</th><th>Nombre {periode ? `(${periode})` : ""}</th><th /></tr></thead>
          <tbody>
            {plan.sections.map((s, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-1 pr-1"><input className={cn(champ, "w-20 font-mono uppercase")} value={s.code} onChange={(e) => maj({ sections: plan.sections.map((x, j) => (j === i ? { ...x, code: e.target.value.toUpperCase() } : x)) })} /></td>
                <td className="pr-1"><input className={cn(champ, "w-full")} value={s.nom} onChange={(e) => maj({ sections: plan.sections.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)) })} /></td>
                <td className="pr-1"><select className={champ} value={s.type} onChange={(e) => maj({ sections: plan.sections.map((x, j) => (j === i ? { ...x, type: e.target.value as Section["type"] } : x)) })}><option value="PRINCIPALE">Principale</option><option value="AUXILIAIRE">Auxiliaire</option></select></td>
                <td className="pr-1">{s.type === "PRINCIPALE" && <input className={cn(champ, "w-full")} placeholder="Heure machine…" value={s.uniteOeuvre ?? ""} onChange={(e) => maj({ sections: plan.sections.map((x, j) => (j === i ? { ...x, uniteOeuvre: e.target.value } : x)) })} />}</td>
                <td className="pr-1">{s.type === "PRINCIPALE" && periode && <input className={cn(champ, "w-28")} inputMode="numeric" value={unitesPeriode[s.code] ?? ""} onChange={(e) => setD({ ...d, unites: { ...d.unites, [periode]: { ...unitesPeriode, [s.code]: Number(e.target.value.replace(/\s/g, "")) || 0 } } })} />}</td>
                <td><button onClick={() => maj({ sections: plan.sections.filter((_, j) => j !== i) })} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => maj({ sections: [...plan.sections, { code: `S${plan.sections.length + 1}`, nom: "Nouvelle section", type: "PRINCIPALE" }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Section</button>
      </div>

      <div className="apix-card p-4">
        <h3 className="font-bold">Clés de répartition (%)</h3>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th>Code</th><th>Nom</th>{codes.map((c) => <th key={c} className="text-right">{c}</th>)}<th className="text-right">Total</th><th /></tr></thead>
            <tbody>
              {plan.cles.map((k, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="py-1 pr-1"><input className={cn(champ, "w-20 font-mono uppercase")} value={k.code} onChange={(e) => maj({ cles: plan.cles.map((x, j) => (j === i ? { ...x, code: e.target.value.toUpperCase() } : x)) })} /></td>
                  <td className="pr-1"><input className={cn(champ, "w-40")} value={k.nom} onChange={(e) => maj({ cles: plan.cles.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)) })} /></td>
                  {codes.map((c) => <td key={c} className="pr-1"><input className={cn(champ, "w-16 text-right")} inputMode="decimal" value={k.repartition[c] ?? ""} onChange={(e) => maj({ cles: plan.cles.map((x, j) => (j === i ? { ...x, repartition: { ...x.repartition, [c]: Number(e.target.value.replace(",", ".")) || 0 } } : x)) })} /></td>)}
                  <td className={cn("text-right font-semibold", Math.abs(pct(k.repartition) - 100) > 0.01 && "text-[#B91C1C]")}>{pct(k.repartition)} %</td>
                  <td><button onClick={() => maj({ cles: plan.cles.filter((_, j) => j !== i) })} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={() => maj({ cles: [...plan.cles, { code: `K${plan.cles.length + 1}`, nom: "Nouvelle clé", repartition: {} }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Clé</button>
      </div>

      <div className="apix-card p-4">
        <h3 className="font-bold">Affectation des comptes</h3>
        <p className="text-xs text-muted-foreground">Par préfixe de compte (classes 6 et 7) : la règle la plus précise l&apos;emporte. Les charges non incorporables (ex. 67 frais financiers, 69 impôts) restent hors analytique.</p>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th>Préfixe</th><th>Affectation</th><th /></tr></thead>
          <tbody>
            {plan.regles.map((r, i) => {
              const valeur = r.nonIncorporable ? "NI" : r.section ? `S:${r.section}` : r.cle ? `K:${r.cle}` : "";
              return (
                <tr key={i} className="border-t border-border">
                  <td className="py-1 pr-1"><input className={cn(champ, "w-24 font-mono")} value={r.prefixe} onChange={(e) => maj({ regles: plan.regles.map((x, j) => (j === i ? { ...x, prefixe: e.target.value.replace(/\D/g, "") } : x)) })} /></td>
                  <td className="pr-1">
                    <select className={cn(champ, "w-full")} value={valeur} onChange={(e) => { const v = e.target.value; maj({ regles: plan.regles.map((x, j) => (j === i ? { prefixe: x.prefixe, nonIncorporable: v === "NI", section: v.startsWith("S:") ? v.slice(2) : null, cle: v.startsWith("K:") ? v.slice(2) : null } : x)) }); }}>
                      <option value="">—</option>
                      <optgroup label="Section directe">{plan.sections.map((s) => <option key={s.code} value={`S:${s.code}`}>{s.nom}</option>)}</optgroup>
                      <optgroup label="Clé de répartition">{plan.cles.map((k) => <option key={k.code} value={`K:${k.code}`}>{k.nom}</option>)}</optgroup>
                      <option value="NI">Non incorporable</option>
                    </select>
                  </td>
                  <td><button onClick={() => maj({ regles: plan.regles.filter((_, j) => j !== i) })} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <button onClick={() => maj({ regles: [...plan.regles, { prefixe: "6", section: null, cle: null }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Règle</button>
      </div>

      {plan.sections.some((s) => s.type === "AUXILIAIRE") && (
        <div className="apix-card p-4">
          <h3 className="font-bold">Répartition secondaire des sections auxiliaires (%)</h3>
          <p className="text-xs text-muted-foreground">Les prestations réciproques entre auxiliaires sont résolues automatiquement.</p>
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th>Auxiliaire</th>{codes.map((c) => <th key={c} className="text-right">{c}</th>)}<th className="text-right">Total</th></tr></thead>
            <tbody>
              {plan.sections.filter((s) => s.type === "AUXILIAIRE").map((a) => {
                const c = plan.cessions.find((x) => x.auxiliaire === a.code) ?? { auxiliaire: a.code, repartition: {} };
                const setRep = (code: string, v: number) => { const rep = { ...c.repartition, [code]: v }; maj({ cessions: [...plan.cessions.filter((x) => x.auxiliaire !== a.code), { auxiliaire: a.code, repartition: rep }] }); };
                return (
                  <tr key={a.code} className="border-t border-border">
                    <td className="py-1 font-semibold">{a.nom}</td>
                    {codes.map((code) => <td key={code} className="pr-1">{code === a.code ? <span className="block text-right text-muted-foreground">—</span> : <input className={cn(champ, "w-16 text-right")} inputMode="decimal" value={c.repartition[code] ?? ""} onChange={(e) => setRep(code, Number(e.target.value.replace(",", ".")) || 0)} />}</td>)}
                    <td className={cn("text-right font-semibold", Math.abs(pct(c.repartition) - 100) > 0.01 && "text-[#B91C1C]")}>{pct(c.repartition)} %</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
