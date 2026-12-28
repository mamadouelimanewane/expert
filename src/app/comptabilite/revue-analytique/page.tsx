"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { DetailCompte } from "@/components/revision/DetailCompte";
import { Loader2, Calculator, Sparkles, Copy, CheckCircle2, Printer, Save } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Indicateurs, ResultatRevue } from "@/lib/revision/revue-analytique";
import type { Redaction } from "@/lib/revision/redaction-revue";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Revue analytique : les variations N / N-1 sont calculées par l'application ;
// l'IA rédige ensuite commentaires, risques, travaux et questions au client.
// Le collaborateur relit, corrige et marque la revue comme relue.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Revue = { id: string; exercice: string; comparatif: string | null; chiffres: ResultatRevue; redaction: Redaction | null; statut: string; createdAt: string };

const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number | null) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));

const INDICATEURS: [keyof Indicateurs, string, string][] = [
  ["chiffreAffaires", "Chiffre d'affaires", ""], ["margeBrute", "Marge brute", ""], ["tauxMargeBrute", "Taux de marge brute", " %"],
  ["chargesPersonnel", "Charges de personnel", ""], ["poidsPersonnel", "Personnel / CA", " %"], ["resultat", "Résultat", ""],
  ["creancesClients", "Créances clients", ""], ["delaiClientsJours", "Délai clients", " j"], ["dettesFournisseurs", "Dettes fournisseurs", ""],
  ["delaiFournisseursJours", "Délai fournisseurs", " j"], ["tresorerieNette", "Trésorerie nette", ""], ["capitauxPropres", "Capitaux propres", ""],
];

const MOTIFS: Record<string, string> = { hausse: "Hausse", baisse: "Baisse", nouveau: "Nouveau", disparu: "Soldé", changement_de_sens: "Change de sens" };

export default function RevueAnalytiquePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [balances, setBalances] = useState<{ periode: string; equilibree: boolean }[]>([]);
  const [revues, setRevues] = useState<Revue[]>([]);
  const [n, setN] = useState("");
  const [n1, setN1] = useState("");
  const [revue, setRevue] = useState<Revue | null>(null);
  const [texte, setTexte] = useState<Redaction | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/clients").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const charger = useCallback(() => {
    if (!clientId) return;
    setRevue(null); setTexte(null);
    fetch(`/api/revision/revue-analytique?clientId=${clientId}`).then((r) => r.json()).then((d) => {
      const b = d.balances ?? [];
      setBalances(b); setRevues(d.revues ?? []);
      setN(b[0]?.periode ?? ""); setN1(b[1]?.periode ?? "");
    }).catch(() => {});
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (r: Revue) => { setRevue(r); setTexte(r.redaction); };

  const lancer = async (rediger: boolean) => {
    setOccupe(rediger ? "ia" : "calcul");
    try {
      const r = await fetch("/api/revision/revue-analytique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, periodeN: n, periodeN1: n1, rediger }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Revue impossible"); return; }
      setRevues((rs) => [j.revue, ...rs]);
      ouvrir(j.revue);
    } finally { setOccupe(null); }
  };

  const enregistrer = async (statut?: string) => {
    if (!revue) return;
    setOccupe("save");
    try {
      const r = await fetch("/api/revision/revue-analytique", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: revue.id, ...(texte ? { redaction: texte } : {}), ...(statut ? { statut } : {}) }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Enregistrement impossible"); return; }
      setRevue(j.revue); setRevues((rs) => rs.map((x) => (x.id === j.revue.id ? j.revue : x)));
      toast.success(statut === "RELUE" ? "Revue marquée comme relue" : "Modifications enregistrées");
    } finally { setOccupe(null); }
  };

  const copierQuestions = () => {
    if (!texte?.questionsClient.length) return;
    navigator.clipboard.writeText(texte.questionsClient.map((q, i) => `${i + 1}. ${q}`).join("\n")).then(() => toast.success("Questions copiées"));
  };

  const c = revue?.chiffres;
  const commentaireDe = (id: string) => texte?.cycles.find((x) => x.id === id);
  const majCycle = (id: string, commentaire: string) => setTexte((t) => t && { ...t, cycles: t.cycles.some((x) => x.id === id) ? t.cycles.map((x) => (x.id === id ? { ...x, commentaire } : x)) : [...t.cycles, { id, commentaire, risques: [], travaux: [] }] });

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <h2 className="page-title">Revue analytique</h2>
        <p className="page-subtitle">Les variations entre deux balances, cycle par cycle. L&apos;IA rédige les commentaires et les questions au client ; vous relisez et corrigez.</p>
      </div>

      <div className="apix-card p-4 flex flex-wrap items-end gap-3 print:hidden">
        <label className="text-xs">Dossier<br />
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 rounded-lg border border-border bg-background px-3 py-2 text-sm">{clients.map((x) => <option key={x.id} value={x.id}>{nomClient(x)}</option>)}</select>
        </label>
        <label className="text-xs">Balance N<br />
          <select value={n} onChange={(e) => setN(e.target.value)} className="mt-1 rounded-lg border border-border bg-background px-3 py-2 text-sm">{balances.map((b) => <option key={b.periode} value={b.periode}>{b.periode}</option>)}</select>
        </label>
        <label className="text-xs">Comparée à<br />
          <select value={n1} onChange={(e) => setN1(e.target.value)} className="mt-1 rounded-lg border border-border bg-background px-3 py-2 text-sm">{balances.map((b) => <option key={b.periode} value={b.periode}>{b.periode}</option>)}</select>
        </label>
        <button disabled={!!occupe || balances.length < 2} onClick={() => lancer(false)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">
          {occupe === "calcul" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}Calculer
        </button>
        <button disabled={!!occupe || balances.length < 2} onClick={() => lancer(true)} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">
          {occupe === "ia" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Calculer et rédiger avec l&apos;IA
        </button>
        {balances.length < 2 && <p className="w-full text-xs text-[#B45309]">Il faut deux balances importées pour ce dossier (Comptabilité › États financiers › Import).</p>}
      </div>

      {revues.length > 0 && !revue && (
        <div className="apix-card p-4 print:hidden">
          <div className="text-sm font-bold">Revues précédentes</div>
          {revues.map((r) => (
            <button key={r.id} onClick={() => ouvrir(r)} className="mt-1 flex w-full justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-muted">
              <span>{r.exercice} comparée à {r.comparatif} {r.redaction ? "· rédigée" : "· chiffres seuls"}</span>
              <span className={cn("text-xs font-bold", r.statut === "RELUE" ? "text-[#047857]" : "text-muted-foreground")}>{r.statut === "RELUE" ? "Relue" : "Brouillon"} · {new Date(r.createdAt).toLocaleDateString("fr-FR")}</span>
            </button>
          ))}
        </div>
      )}

      {revue && c && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm"><b>Exercice {revue.exercice}</b> comparé à {revue.comparatif} · seuil de signification {f(c.seuil)} FCFA</div>
            <div className="flex gap-2 print:hidden">
              <button onClick={() => setRevue(null)} className="rounded-lg border border-border px-3 py-1.5 text-xs">Retour</button>
              {texte && <button disabled={occupe === "save"} onClick={() => enregistrer()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Save className="h-3.5 w-3.5" />Enregistrer</button>}
              <button disabled={occupe === "save" || revue.statut === "RELUE"} onClick={() => enregistrer("RELUE")} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs disabled:opacity-50"><CheckCircle2 className="h-3.5 w-3.5" />{revue.statut === "RELUE" ? "Relue" : "Marquer comme relue"}</button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer className="h-3.5 w-3.5" />Imprimer</button>
            </div>
          </div>

          <div className="apix-card p-4 overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Indicateur</th><th className="py-1 font-medium text-right">{revue.exercice}</th><th className="py-1 font-medium text-right">{revue.comparatif}</th></tr></thead>
              <tbody>{INDICATEURS.map(([k, l, u]) => <tr key={k} className="border-t border-border"><td className="py-1.5">{l}</td><td className="py-1.5 text-right tabular-nums font-bold">{f(c.indicateursN[k])}{c.indicateursN[k] != null ? u : ""}</td><td className="py-1.5 text-right tabular-nums">{f(c.indicateursN1[k])}{c.indicateursN1[k] != null ? u : ""}</td></tr>)}</tbody>
            </table>
          </div>

          {texte && (
            <div className="apix-card p-4">
              <div className="text-sm font-bold">Synthèse <span className="ml-1 text-[11px] font-normal text-muted-foreground">rédigée par l&apos;IA, à relire</span></div>
              <textarea value={texte.synthese} onChange={(e) => setTexte({ ...texte, synthese: e.target.value })} rows={5} className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-sm print:border-0" />
            </div>
          )}

          {c.cycles.filter((cy) => cy.comptesSignificatifs.length > 0 || commentaireDe(cy.id)).map((cy) => {
            const t = commentaireDe(cy.id);
            return (
              <div key={cy.id} className="apix-card p-4 break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-bold">{cy.nom}</div>
                  <div className="text-xs text-muted-foreground">Solde {f(cy.totalN)} contre {f(cy.totalN1)} · variation <b className="text-foreground">{f(cy.variation)}</b></div>
                </div>
                {cy.comptesSignificatifs.length > 0 && (
                  <table className="mt-2 w-full text-xs">
                    <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Compte</th><th className="py-1 font-medium text-right">N</th><th className="py-1 font-medium text-right">N-1</th><th className="py-1 font-medium text-right">Variation</th><th className="py-1 font-medium text-right">%</th><th className="py-1 font-medium text-right">Nature</th></tr></thead>
                    <tbody>{cy.comptesSignificatifs.map((v) => <Fragment key={v.numero}><tr className="border-t border-border cursor-pointer hover:bg-muted/40" title="Voir les écritures" onClick={() => setOuvert(ouvert === v.numero ? null : v.numero)}><td className="py-1 underline decoration-dotted">{v.numero} {v.intitule}</td><td className="py-1 text-right tabular-nums">{f(v.soldeN)}</td><td className="py-1 text-right tabular-nums">{f(v.soldeN1)}</td><td className="py-1 text-right tabular-nums font-bold">{f(v.variation)}</td><td className="py-1 text-right tabular-nums">{v.variationPct == null ? "—" : `${v.variationPct} %`}</td><td className="py-1 text-right">{MOTIFS[v.motif]}</td></tr>{ouvert === v.numero && <tr><td colSpan={6}><DetailCompte clientId={clientId} compte={v.numero} periode={revue.exercice} /></td></tr>}</Fragment>)}</tbody>
                  </table>
                )}
                {texte && (
                  <div className="mt-3 space-y-2">
                    <textarea value={t?.commentaire ?? ""} onChange={(e) => majCycle(cy.id, e.target.value)} rows={3} placeholder="Commentaire du cycle" className="w-full rounded-lg border border-border bg-background p-2 text-sm print:border-0" />
                    {t && (t.risques.length > 0 || t.travaux.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {t.risques.length > 0 && <div><div className="font-bold">Risques</div><ul className="mt-1 list-disc pl-4 space-y-0.5">{t.risques.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                        {t.travaux.length > 0 && <div><div className="font-bold">Travaux à mener</div><ul className="mt-1 list-disc pl-4 space-y-0.5">{t.travaux.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {texte && texte.questionsClient.length > 0 && (
            <div className="apix-card p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold">Questions au client</div>
                <button onClick={copierQuestions} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs print:hidden"><Copy className="h-3.5 w-3.5" />Copier</button>
              </div>
              <ol className="mt-2 list-decimal pl-5 space-y-1 text-sm">{texte.questionsClient.map((q, i) => <li key={i}>{q}</li>)}</ol>
            </div>
          )}
          {!texte && <p className="text-xs text-muted-foreground print:hidden">Chiffres seuls. Relancez avec « Calculer et rédiger avec l&apos;IA » pour obtenir les commentaires et les questions au client.</p>}
        </div>
      )}
    </div>
  );
}
