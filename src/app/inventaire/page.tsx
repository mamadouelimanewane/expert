"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boxes, Loader2, Plus, X, Building2, Package } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Campagne = { id: string; titre: string; client: string; type: "IMMOBILISATIONS" | "STOCKS"; dateInventaire: string; statut: string; comptages: number; nbArticlesTheoriques: number | null; sites: string[] };
const STATUT: Record<string, string> = { PREPARATION: "Préparation", COMPTAGE: "Comptage en cours", RAPPROCHEMENT: "Rapprochement", CLOTUREE: "Clôturée" };

export default function InventairePage() {
  const router = useRouter();
  const [campagnes, setCampagnes] = useState<Campagne[] | null>(null);
  const [creation, setCreation] = useState(false);
  const charger = useCallback(() => { fetch("/api/inventaire").then((r) => r.json()).then((d) => setCampagnes(d.campagnes ?? [])).catch(() => setCampagnes([])); }, []);
  useEffect(() => { charger(); }, [charger]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="page-title">Inventaires physiques</h2>
          <p className="page-subtitle">Comptage sur le terrain depuis un téléphone — même sans réseau —, rapprochement avec le fichier des immobilisations ou la liste des stocks, écarts valorisés et écritures proposées.</p>
        </div>
        <button onClick={() => setCreation(true)} className="apix-btn-primary inline-flex items-center gap-2"><Plus className="h-4 w-4" />Nouvelle campagne</button>
      </div>
      {!campagnes ? <Loader2 className="h-5 w-5 animate-spin" /> : campagnes.length === 0 ? (
        <div className="apix-card p-10 text-center"><Boxes className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-2 font-semibold">Aucune campagne d&apos;inventaire.</p><p className="text-sm text-muted-foreground">Créez-en une pour un client : les équipes comptent ensuite depuis leur téléphone.</p></div>
      ) : (
        <div className="apix-card divide-y divide-border">
          {campagnes.map((c) => (
            <Link key={c.id} href={`/inventaire/${c.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-muted/40">
              {c.type === "STOCKS" ? <Package className="h-5 w-5 text-primary" /> : <Building2 className="h-5 w-5 text-primary" />}
              <div className="min-w-0 flex-1"><div className="font-semibold">{c.titre}</div><div className="text-xs text-muted-foreground">{c.client} · {new Date(c.dateInventaire).toLocaleDateString("fr-FR")}{c.sites.length ? ` · ${c.sites.join(", ")}` : ""}</div></div>
              <span className="text-xs text-muted-foreground">{c.comptages} comptage(s){c.nbArticlesTheoriques ? ` · ${c.nbArticlesTheoriques} articles` : ""}</span>
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", c.statut === "CLOTUREE" ? "bg-slate-100 text-[#475569]" : "bg-emerald-100 text-[#065F46]")}>{STATUT[c.statut] ?? c.statut}</span>
            </Link>
          ))}
        </div>
      )}
      {creation && <NouvelleCampagne fermer={() => setCreation(false)} ouvrir={(id) => router.push(`/inventaire/${id}`)} />}
    </div>
  );
}

function NouvelleCampagne({ fermer, ouvrir }: { fermer: () => void; ouvrir: (id: string) => void }) {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [f, setF] = useState({ clientId: "", type: "IMMOBILISATIONS", titre: "", dateInventaire: new Date().toISOString().slice(0, 10), sites: "", doubleComptage: false, listeTheorique: "" });
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {}); }, []);
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";
  const creer = async () => {
    setEnvoi(true);
    try {
      const r = await fetch("/api/inventaire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!r.ok) toast.error(j.error || "Création impossible"); else ouvrir(j.id);
    } finally { setEnvoi(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fermer}>
      <div className="w-full max-w-xl space-y-3 rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="font-bold">Nouvelle campagne d&apos;inventaire</h3><button onClick={fermer}><X className="h-4 w-4" /></button></div>
        <select className={champ} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}><option value="">Client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <div className="grid grid-cols-2 gap-2">
          {(["IMMOBILISATIONS", "STOCKS"] as const).map((t) => <button key={t} onClick={() => setF({ ...f, type: t })} className={cn("rounded-lg border px-3 py-2 text-sm font-semibold", f.type === t ? "border-primary bg-primary/10 text-primary" : "border-border")}>{t === "STOCKS" ? "Stocks" : "Immobilisations"}</button>)}
        </div>
        <input className={champ} placeholder="Intitulé (ex. Inventaire de clôture 2026 — usine de Mbao)" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted-foreground">Date d&apos;inventaire<input type="date" className={champ} value={f.dateInventaire} onChange={(e) => setF({ ...f, dateInventaire: e.target.value })} /></label>
          <label className="text-[11px] text-muted-foreground">Sites (séparés par des virgules)<input className={champ} value={f.sites} onChange={(e) => setF({ ...f, sites: e.target.value })} placeholder="Siège, Usine, Dépôt" /></label>
        </div>
        {f.type === "STOCKS" ? (
          <>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.doubleComptage} onChange={(e) => setF({ ...f, doubleComptage: e.target.checked })} />Double comptage (deux équipes, recomptage des écarts)</label>
            <textarea className={cn(champ, "font-mono text-xs")} rows={6} placeholder={"Liste théorique, une ligne par article :\ncode ; libellé ; quantité ; coût unitaire ; site (facultatif)\nA1;Ciment 50 kg;100;5000;Dépôt"} value={f.listeTheorique} onChange={(e) => setF({ ...f, listeTheorique: e.target.value })} />
          </>
        ) : <p className="text-xs text-muted-foreground">Le référentiel est le fichier des immobilisations du client (Audit, fichier des immobilisations). Les biens trouvés sur place mais absents du fichier seront signalés.</p>}
        <button disabled={!f.clientId || envoi} onClick={creer} className="apix-btn-primary w-full disabled:opacity-50">{envoi ? "Création…" : "Créer la campagne"}</button>
      </div>
    </div>
  );
}
