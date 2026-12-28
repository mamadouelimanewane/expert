"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Check, X, Sparkles, Brain, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { confirmer } from "@/components/ui/Confirmation";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Revue des imputations : le collaborateur valide ou corrige chaque ligne en
// attente. Chaque décision est retenue pour le dossier : la prochaine fois, le
// même libellé arrive déjà sur les bons comptes. L'IA propose une imputation
// pour les lignes au compte d'attente ; rien n'est écrit sans validation.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Ligne = { id: string; date: string; libelle: string; montant: number; debitCompte: string; debitIntitule: string; creditCompte: string; creditIntitule: string; confidenceScore: number; imputationNote?: string | null; status: string; source: string };
type Edition = { debitCompte: string; debitIntitule: string; creditCompte: string; creditIntitule: string };
type Suggestion = { id: string; compte: string; intitule: string; confiance: number; justification: string; pieceAttendue?: string | null };
type Memoire = { id: string; libelleExemple: string; sens: string; debitCompte: string; debitIntitule: string; creditCompte: string; creditIntitule: string; validations: number; corrections: number };

const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} F`;
const attente = (c: string) => /^47[01]/.test(c);

export default function RevueImputations() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [edition, setEdition] = useState<Record<string, Edition>>({});
  const [suggestions, setSuggestions] = useState<Record<string, Suggestion>>({});
  const [memoires, setMemoires] = useState<Memoire[]>([]);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [voirMemoire, setVoirMemoire] = useState(false);

  useEffect(() => {
    fetch("/api/clients").then((r) => r.json()).then((d) => {
      const liste: Client[] = d.clients ?? [];
      setClients(liste);
      if (liste[0]) setClientId(dossierParDefaut(liste));
    }).catch(() => {});
  }, []);

  const charger = useCallback(() => {
    if (!clientId) return;
    setLignes(null); setSuggestions({}); setEdition({});
    fetch(`/api/tpe/journals?clientId=${clientId}`).then((r) => r.json()).then((d) => {
      const l: Ligne[] = (d.journals ?? []).filter((x: Ligne) => x.status === "PENDING");
      setLignes(l);
      setEdition(Object.fromEntries(l.map((x) => [x.id, { debitCompte: x.debitCompte, debitIntitule: x.debitIntitule, creditCompte: x.creditCompte, creditIntitule: x.creditIntitule }])));
    }).catch(() => setLignes([]));
    fetch(`/api/imputation/memoire?clientId=${clientId}`).then((r) => r.json()).then((d) => setMemoires(d.memoires ?? [])).catch(() => {});
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const enAttente = useMemo(() => (lignes ?? []).filter((l) => attente(l.debitCompte) || attente(l.creditCompte)), [lignes]);

  const suggerer = async () => {
    setOccupe("ia");
    try {
      const r = await fetch("/api/imputation/suggestions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Suggestions impossibles"); return; }
      if (!j.suggestions?.length) { toast.info(j.message || "Aucune proposition."); return; }
      const parId: Record<string, Suggestion> = Object.fromEntries(j.suggestions.map((s: Suggestion) => [s.id, s]));
      setSuggestions(parId);
      // Pré-remplit la contrepartie du 471 ; le collaborateur relit avant de valider.
      setEdition((e) => {
        const n = { ...e };
        for (const l of lignes ?? []) {
          const s = parId[l.id];
          if (!s) continue;
          n[l.id] = attente(l.debitCompte)
            ? { ...n[l.id], debitCompte: s.compte, debitIntitule: s.intitule }
            : { ...n[l.id], creditCompte: s.compte, creditIntitule: s.intitule };
        }
        return n;
      });
      toast.success(`${j.suggestions.length} proposition(s) : relisez-les avant de valider.`);
    } finally { setOccupe(null); }
  };

  const decider = async (l: Ligne, statut: "APPROVED" | "REJECTED") => {
    let corps: Record<string, unknown> = { id: l.id, status: statut };
    if (statut === "REJECTED") {
      const motif = prompt("Motif du rejet (5 caractères au moins) :");
      if (!motif) return;
      corps.reason = motif;
    } else {
      const e = edition[l.id];
      const change = e && (e.debitCompte !== l.debitCompte || e.creditCompte !== l.creditCompte || e.debitIntitule !== l.debitIntitule || e.creditIntitule !== l.creditIntitule);
      if (change) corps = { ...corps, correction: e };
    }
    setOccupe(l.id);
    try {
      const r = await fetch("/api/tpe/journals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Action impossible"); return; }
      setLignes((ls) => (ls ?? []).filter((x) => x.id !== l.id));
      if (statut === "APPROVED") fetch(`/api/imputation/memoire?clientId=${clientId}`).then((r2) => r2.json()).then((d) => setMemoires(d.memoires ?? [])).catch(() => {});
    } finally { setOccupe(null); }
  };

  const oublier = async (m: Memoire) => {
    if (!(await confirmer(`Oublier l'imputation apprise pour « ${m.libelleExemple} » ?`))) return;
    const r = await fetch(`/api/imputation/memoire?id=${m.id}`, { method: "DELETE" });
    if (r.ok) setMemoires((ms) => ms.filter((x) => x.id !== m.id)); else toast.error("Suppression impossible");
  };

  const champ = (id: string, cle: keyof Edition, large = false) => (
    <input value={edition[id]?.[cle] ?? ""} onChange={(ev) => setEdition((e) => ({ ...e, [id]: { ...e[id], [cle]: ev.target.value } }))}
      className={cn("rounded border border-border bg-background px-1.5 py-1 text-xs", large ? "w-full min-w-[140px]" : "w-20 tabular-nums")} />
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">Revue des imputations</h2>
        <p className="page-subtitle">Validez ou corrigez les écritures proposées. Chaque décision est retenue pour ce dossier : le même libellé sera imputé de la même façon la prochaine fois.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
          {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
        </select>
        <button disabled={occupe === "ia" || enAttente.length === 0} onClick={suggerer} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">
          {occupe === "ia" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Proposer avec l&apos;IA ({enAttente.length} en attente)
        </button>
        <button onClick={() => setVoirMemoire((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm">
          <Brain className="h-4 w-4" />Imputations apprises ({memoires.length})
        </button>
      </div>

      {voirMemoire && (
        <div className="apix-card p-4">
          <div className="text-sm font-bold">Ce que le cabinet a appris sur ce dossier</div>
          {memoires.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Rien encore : validez ou corrigez des lignes pour commencer.</p> : (
            <table className="mt-2 w-full text-xs">
              <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Libellé type</th><th className="py-1 font-medium">Imputation</th><th className="py-1 font-medium text-right">Validations</th><th /></tr></thead>
              <tbody>{memoires.map((m) => (
                <tr key={m.id} className="border-t border-border">
                  <td className="py-1.5">{m.libelleExemple}</td>
                  <td className="py-1.5">{m.sens === "sortie" ? `${m.debitCompte} ${m.debitIntitule}` : `${m.creditCompte} ${m.creditIntitule}`}</td>
                  <td className="py-1.5 text-right tabular-nums">{m.validations}{m.corrections ? ` (${m.corrections} corr.)` : ""}</td>
                  <td className="py-1.5 text-right"><button title="Oublier" onClick={() => oublier(m)}><Trash2 className="h-3.5 w-3.5 text-muted-foreground" /></button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}

      {lignes === null ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>
        : lignes.length === 0 ? <div className="apix-card p-8 text-center text-sm text-muted-foreground">Aucune écriture à revoir pour ce dossier.</div>
        : (
          <div className="apix-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-muted-foreground border-b border-border">
                <th className="p-2 font-medium">Date</th><th className="p-2 font-medium">Libellé</th><th className="p-2 font-medium text-right">Montant</th>
                <th className="p-2 font-medium">Débit</th><th className="p-2 font-medium">Crédit</th><th className="p-2 font-medium">Origine</th><th className="p-2" />
              </tr></thead>
              <tbody>{lignes.map((l) => {
                const s = suggestions[l.id];
                return (
                  <tr key={l.id} className={cn("border-b border-border align-top", (attente(edition[l.id]?.debitCompte ?? "") || attente(edition[l.id]?.creditCompte ?? "")) && "bg-[#FEF3C7]/40")}>
                    <td className="p-2 whitespace-nowrap">{l.date}</td>
                    <td className="p-2 min-w-[200px]">{l.libelle}</td>
                    <td className="p-2 text-right tabular-nums whitespace-nowrap font-bold">{fcfa(l.montant)}</td>
                    <td className="p-2"><div className="flex flex-col gap-1">{champ(l.id, "debitCompte")}{champ(l.id, "debitIntitule", true)}</div></td>
                    <td className="p-2"><div className="flex flex-col gap-1">{champ(l.id, "creditCompte")}{champ(l.id, "creditIntitule", true)}</div></td>
                    <td className="p-2 max-w-[260px] text-muted-foreground">
                      {s ? <span><b className="text-primary">IA ({Math.round(s.confiance * 100)} %)</b> : {s.justification}{s.pieceAttendue ? ` Pièce : ${s.pieceAttendue}` : ""}</span>
                        : <span>{(l.imputationNote ?? "").replace(" [PIÈCE À RÉCLAMER]", "")}</span>}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      <button disabled={occupe === l.id} onClick={() => decider(l, "APPROVED")} title="Valider" className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded bg-[#047857] text-[#FFFFFF] disabled:opacity-50"><Check className="h-4 w-4" /></button>
                      <button disabled={occupe === l.id} onClick={() => decider(l, "REJECTED")} title="Rejeter" className="inline-flex h-7 w-7 items-center justify-center rounded border border-border"><X className="h-4 w-4" /></button>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
    </div>
  );
}
