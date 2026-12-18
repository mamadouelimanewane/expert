"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Info, Loader2, Save, XCircle } from "lucide-react";
import { toast } from "@/lib/toast";

// Contrôle des états financiers et des annexes avant signature : contrôles
// chiffrés sur la balance, puis informations d'annexe exigées par les soldes,
// cochées une à une par le collaborateur.

type Controle = { id: string; titre: string; gravite: "BLOQUANT" | "A_JUSTIFIER" | "INFO"; ok: boolean; detail: string };
type Annexe = { id: string; titre: string; requise: boolean; raison: string };

export default function ControleEtatsPage() {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [date, setDate] = useState(`${new Date().getFullYear() - 1}-12-31`);
  const [d, setD] = useState<{ nbEcritures: number; controles: Controle[]; annexes: Annexe[] } | null>(null);
  const [cochees, setCochees] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json())
      .then((x) => setClients((x.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);
  const charger = useCallback(async () => {
    if (!clientId) return;
    setChargement(true);
    try {
      const r = await fetch(`/api/audit/controle-etats?clientId=${clientId}&date=${date}`); const x = await r.json();
      if (!r.ok) { toast.error(x.error); return; }
      setD(x); setCochees(new Set(x.cochees)); setNotes(x.notes ?? {});
    } finally { setChargement(false); }
  }, [clientId, date]);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async () => {
    const r = await fetch("/api/audit/controle-etats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, date, cochees: [...cochees], notes }) });
    if (r.ok) toast.success("Avancement enregistré."); else toast.error("Enregistrement impossible.");
  };

  const bloquants = d?.controles.filter((c) => !c.ok && c.gravite === "BLOQUANT").length ?? 0;
  const aJustifier = d?.controles.filter((c) => !c.ok && c.gravite === "A_JUSTIFIER").length ?? 0;
  const requises = d?.annexes.filter((a) => a.requise) ?? [];
  const faites = requises.filter((a) => cochees.has(a.id)).length;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><ClipboardCheck /> Contrôle des états financiers et des annexes</h1>
        <p className="page-subtitle">Avant de signer : la balance est passée au crible (équilibre, soldes anormaux, comptes d&apos;attente, amortissements, TVA, charges sociales), puis chaque information d&apos;annexe exigée par les soldes est listée et cochée quand elle est rédigée.</p>
      </div>
      <div className="apix-card p-4 flex flex-wrap items-center gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm min-w-64"><option value="">Dossier…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <label className="text-sm flex items-center gap-2">Date d&apos;arrêté <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm" /></label>
        {chargement && <Loader2 className="animate-spin" size={18} />}
        {d && <span className="text-xs text-muted-foreground">{d.nbEcritures} écritures analysées</span>}
      </div>

      {d && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">Points bloquants</p><p className={`mt-1 text-2xl font-bold ${bloquants ? "text-[#B91C1C]" : "text-[#065F46]"}`}>{bloquants}</p></div>
            <div className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">À justifier</p><p className={`mt-1 text-2xl font-bold ${aJustifier ? "text-[#B45309]" : "text-[#065F46]"}`}>{aJustifier}</p></div>
            <div className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">Annexe rédigée</p><p className="mt-1 text-2xl font-bold">{faites} / {requises.length}</p></div>
          </div>

          <div className="apix-card p-4 space-y-2">
            <h2 className="font-semibold">Contrôles chiffrés</h2>
            {d.controles.map((c) => (
              <div key={c.id} className="flex items-start gap-2 border-t border-border pt-2 text-sm">
                {c.ok ? (c.gravite === "INFO" ? <Info size={18} className="text-[#0369A1] shrink-0" /> : <CheckCircle2 size={18} className="text-[#065F46] shrink-0" />) : c.gravite === "BLOQUANT" ? <XCircle size={18} className="text-[#B91C1C] shrink-0" /> : <AlertTriangle size={18} className="text-[#B45309] shrink-0" />}
                <div><p className="font-medium">{c.titre}</p><p className="text-xs text-muted-foreground">{c.detail}</p></div>
              </div>
            ))}
          </div>

          <div className="apix-card p-4 space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Informations à fournir en annexe</h2><button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-2 text-sm"><Save size={14} /> Enregistrer</button></div>
            {d.annexes.map((a) => (
              <div key={a.id} className={`border-t border-border pt-2 text-sm ${a.requise ? "" : "opacity-60"}`}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={cochees.has(a.id)} onChange={(e) => { const n = new Set(cochees); if (e.target.checked) n.add(a.id); else n.delete(a.id); setCochees(n); }} />
                  <span><span className="font-medium">{a.titre}</span>{a.requise && <span className="ml-2 rounded bg-amber-100 px-1.5 text-[10px] font-bold text-[#92400E]">À FOURNIR</span>}<br /><span className="text-xs text-muted-foreground">{a.raison}</span></span>
                </label>
                {a.requise && <input value={notes[a.id] ?? ""} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} placeholder="Référence de la note, commentaire…" className="mt-1 ml-6 w-[calc(100%-1.5rem)] rounded border border-border bg-background px-2 py-1 text-xs" />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
