"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, RotateCcw } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Segment = "TPE" | "PME" | "GRANDE_ENTREPRISE";
type Config = { segment: Segment; modules: string[]; segmentDeduit: boolean; modulesParDefaut: boolean };
type Catalogue = { segments: { id: Segment; libelle: string; description: string }[]; modules: { id: string; libelle: string; description: string; parDefaut: Segment[] }[] };

/** Choix du segment (TPE, PME, grande entreprise) et des modules visibles sur le portail d'un client. */
export function ConfigPortailClient({ clientId }: { clientId: string }) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [segment, setSegment] = useState<Segment>("PME");
  const [modules, setModules] = useState<string[]>([]);
  const [deduit, setDeduit] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    fetch(`/api/clients/${clientId}/portail`).then((r) => r.json()).then((d: Catalogue & { config: Config }) => {
      if (!d.config) return;
      setCatalogue({ segments: d.segments, modules: d.modules });
      setSegment(d.config.segment); setModules(d.config.modules); setDeduit(d.config.segmentDeduit);
    }).catch(() => {});
  }, [clientId]);

  if (!catalogue) return <div className="text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Configuration du portail…</div>;

  const defauts = (s: Segment) => catalogue.modules.filter((m) => m.parDefaut.includes(s)).map((m) => m.id);
  const changerSegment = (s: Segment) => { setSegment(s); setModules(defauts(s)); };
  const basculer = (id: string) => setModules((ms) => (ms.includes(id) ? ms.filter((x) => x !== id) : [...ms, id]));
  const identiquesAuxDefauts = (() => { const d = defauts(segment); return d.length === modules.length && d.every((x) => modules.includes(x)); })();

  const enregistrer = async () => {
    setEnvoi(true);
    try {
      const r = await fetch(`/api/clients/${clientId}/portail`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segment, modules: identiquesAuxDefauts ? null : modules }),
      });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Enregistrement impossible"); return; }
      setDeduit(false);
      toast.success("Portail configuré");
    } finally { setEnvoi(false); }
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Type de portail{deduit && " — proposé d'après le profil"}</p>
        <div className="mt-1 flex flex-col gap-1.5">
          {catalogue.segments.map((s) => (
            <button key={s.id} onClick={() => changerSegment(s.id)} title={s.description}
              className={cn("rounded-lg border px-3 py-2 text-left text-xs font-bold", segment === s.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50")}>
              {s.libelle}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">{catalogue.segments.find((s) => s.id === segment)?.description}</p>
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Modules visibles par le client</p>
        <ul className="mt-1 space-y-1">
          {catalogue.modules.map((m) => (
            <li key={m.id}>
              <label className="flex items-start gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={modules.includes(m.id)} onChange={() => basculer(m.id)} className="mt-0.5" />
                <span><b>{m.libelle}</b> <span className="text-muted-foreground">— {m.description}</span></span>
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex gap-2">
        <button onClick={enregistrer} disabled={envoi} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-primary text-[#FFFFFF] disabled:opacity-50">
          {envoi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}Enregistrer
        </button>
        {!identiquesAuxDefauts && (
          <button onClick={() => setModules(defauts(segment))} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border border-border">
            <RotateCcw className="w-3.5 h-3.5" />Modules par défaut
          </button>
        )}
      </div>
    </div>
  );
}
