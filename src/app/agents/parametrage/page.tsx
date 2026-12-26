"use client";

import { useState } from "react";
import { Loader2, Play, Settings2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { SelecteurDossier, useDossiers } from "@/components/agents/commun";

type Compte = { numero: string; intitule: string; utilisations: number; connu: boolean };
type Regle = { cle: string; sens: "entree" | "sortie"; compte: string; intitule: string; occurrences: number; constance: number; exemple: string };
type Propositions = { client: string; clientId: string; comptesDuPlan: number; comptes: Compte[]; regles: Regle[] };

export default function ParametragePage() {
  const dossiers = useDossiers();
  const [clientId, setClientId] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [p, setP] = useState<Propositions | null>(null);
  const [comptes, setComptes] = useState<Set<string>>(new Set());
  const [regles, setRegles] = useState<Set<string>>(new Set());

  const analyser = async () => {
    if (!clientId) { toast.error("Choisissez un dossier."); return; }
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/parametrage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Analyse impossible."); return; }
      setP(d);
      setComptes(new Set((d.comptes as Compte[]).filter((c) => c.connu).map((c) => c.numero)));
      setRegles(new Set((d.regles as Regle[]).filter((x) => x.constance >= 90).map((x) => `${x.cle}|${x.sens}`)));
    } finally { setOccupe(false); }
  };

  const appliquer = async () => {
    if (!p) return;
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/parametrage", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, comptes: p.comptes.filter((c) => comptes.has(c.numero)), regles: p.regles.filter((x) => regles.has(`${x.cle}|${x.sens}`)) }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? "Application impossible."); return; }
      toast.success(`${d.comptes} compte(s) ajouté(s) au plan et ${d.regles} règle(s) d'imputation mémorisée(s).`);
      void analyser();
    } finally { setOccupe(false); }
  };

  const basculer = (set: Set<string>, setter: (s: Set<string>) => void, cle: string) => { const n = new Set(set); if (n.has(cle)) n.delete(cle); else n.add(cle); setter(n); };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Assistants IA</p>
        <h1 className="page-title flex items-center gap-2"><Settings2 className="h-6 w-6" /> Agent de paramétrage</h1>
        <p className="page-subtitle max-w-3xl">L&apos;agent lit les écritures du dossier et propose ce qui manque à son paramétrage : les comptes utilisés absents du plan du dossier, et des règles d&apos;imputation apprises des libellés (un mot qui mène toujours au même compte). Rien n&apos;est appliqué sans votre accord, et rien n&apos;est jamais supprimé.</p>
      </header>
      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <SelecteurDossier dossiers={dossiers} valeur={clientId} onChange={setClientId} />
        <button type="button" disabled={occupe} onClick={analyser} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60">{occupe ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Analyser le paramétrage</button>
      </section>

      {p && (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-bold">{p.client}</h2><p className="text-xs text-muted-foreground">{p.comptesDuPlan} compte(s) dans le plan du dossier</p></div>
            <button type="button" disabled={occupe || (!comptes.size && !regles.size)} onClick={appliquer} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">Appliquer la sélection ({comptes.size + regles.size})</button>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Comptes utilisés absents du plan ({p.comptes.length})</h3>
            {p.comptes.length === 0 ? <p className="text-xs text-muted-foreground">Le plan du dossier couvre tous les comptes utilisés.</p> : (
              <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="w-8" /><th>Compte</th><th>Intitulé proposé</th><th className="text-right">Utilisations</th></tr></thead><tbody>
                {p.comptes.map((c) => <tr key={c.numero} className="border-t border-border/60"><td><input type="checkbox" checked={comptes.has(c.numero)} onChange={() => basculer(comptes, setComptes, c.numero)} aria-label={`Ajouter le compte ${c.numero}`} /></td><td className="font-mono">{c.numero}{!c.connu && <span className="ml-1 text-[10px] text-amber-700">hors plan SYSCOHADA</span>}</td><td>{c.intitule}</td><td className="text-right tabular-nums">{c.utilisations}</td></tr>)}
              </tbody></table>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Règles d&apos;imputation apprises ({p.regles.length})</h3>
            {p.regles.length === 0 ? <p className="text-xs text-muted-foreground">Pas encore assez d&apos;écritures répétitives pour proposer des règles (3 occurrences constantes au minimum).</p> : (
              <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="w-8" /><th>Si le libellé contient</th><th>Imputer en</th><th className="text-right">Constance</th><th>Exemple</th></tr></thead><tbody>
                {p.regles.map((x) => { const k = `${x.cle}|${x.sens}`; return <tr key={k} className="border-t border-border/60"><td><input type="checkbox" checked={regles.has(k)} onChange={() => basculer(regles, setRegles, k)} aria-label={`Mémoriser la règle ${x.cle}`} /></td><td className="font-semibold">« {x.cle} » <span className="text-xs font-normal text-muted-foreground">({x.sens === "sortie" ? "dépense" : "recette"})</span></td><td><span className="font-mono">{x.compte}</span> {x.intitule}</td><td className="text-right tabular-nums">{x.constance} % sur {x.occurrences}</td><td className="max-w-[220px] truncate text-xs text-muted-foreground">{x.exemple}</td></tr>; })}
              </tbody></table>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Les règles retenues alimentent la mémoire d&apos;imputation : elles sont proposées à la saisie, le collaborateur garde la main.</p>
          </div>
        </section>
      )}
    </div>
  );
}
