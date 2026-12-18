"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Link2, Loader2, Paperclip, Trash2, AlertTriangle, HelpCircle } from "lucide-react";
import { toast } from "@/lib/toast";

// Chaque chiffre relié à sa pièce : pour un compte et une période, les
// écritures les plus importantes sont rattachées au document qui les justifie ;
// le montant de la pièce (lu par l'OCR ou saisi) est rapproché du montant
// comptabilisé. Le dossier de travail garde la trace de chaque lien.

type Ecriture = { id: string; date: string; libelle: string; montant: number; sens: "D" | "C"; status: string };
type Lien = { id: string; ecritureId: string | null; libelle: string; montantEcriture: number; montantPiece: number | null; statut: "CONCORDANT" | "ECART" | "A_VERIFIER"; document: string; url: string; note: string | null };
type Doc = { id: string; originalName: string | null; fileName: string };
const f = (n: number | null) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
const ICONE = { CONCORDANT: <CheckCircle2 size={14} className="text-[#065F46]" />, ECART: <AlertTriangle size={14} className="text-[#B91C1C]" />, A_VERIFIER: <HelpCircle size={14} className="text-[#B45309]" /> };

function Contenu() {
  const sp = useSearchParams();
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState(sp.get("clientId") ?? "");
  const [compte, setCompte] = useState(sp.get("compte") ?? "6");
  const [periode, setPeriode] = useState((sp.get("periode") ?? String(new Date().getFullYear() - 1)).slice(0, 4));
  const [ecritures, setEcritures] = useState<Ecriture[]>([]);
  const [liens, setLiens] = useState<Lien[]>([]);
  const [stats, setStats] = useState({ total: 0, concordants: 0, ecarts: 0 });
  const [docs, setDocs] = useState<Doc[]>([]);
  const [choix, setChoix] = useState<Record<string, { documentId: string; montant: string }>>({});
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json())
      .then((x) => setClients((x.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);
  const charger = useCallback(async () => {
    if (!clientId || compte.length < 1 || !/^\d{4}$/.test(periode)) return;
    setChargement(true);
    try {
      const compteRequete = compte.length >= 2 ? compte : `${compte}0`.slice(0, 2);
      const [e, l, dd] = await Promise.all([
        fetch(`/api/comptabilite/ecritures-compte?clientId=${clientId}&compte=${compteRequete}&periode=${periode}`).then((r) => r.json()),
        fetch(`/api/audit/preuves?clientId=${clientId}&compte=${compte}`).then((r) => r.json()),
        fetch(`/api/documents?clientId=${clientId}`).then((r) => r.json()),
      ]);
      setEcritures(e.ecritures ?? []); setLiens(l.liens ?? []); setStats(l.stats ?? { total: 0, concordants: 0, ecarts: 0 }); setDocs(dd.documents ?? []);
    } finally { setChargement(false); }
  }, [clientId, compte, periode]);
  useEffect(() => { charger(); }, [charger]);

  const relier = async (e: Ecriture) => {
    const c = choix[e.id];
    if (!c?.documentId) { toast.warning("Choisissez la pièce."); return; }
    const r = await fetch("/api/audit/preuves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      clientId, compte: compte.length >= 2 ? compte : `${compte}0`, ecritureId: e.id, dateEcriture: e.date.slice(0, 10), libelle: e.libelle, montantEcriture: e.montant, documentId: c.documentId,
      montantPiece: c.montant ? Number(c.montant.replace(/\s/g, "").replace(",", ".")) : null,
    }) });
    const d = await r.json();
    if (!r.ok) { toast.error(d.error); return; }
    toast.success(d.statut === "CONCORDANT" ? "Pièce reliée : montants concordants." : d.statut === "ECART" ? "Pièce reliée : écart de montant à analyser." : "Pièce reliée : montant de la pièce à vérifier.");
    charger();
  };
  const retirer = async (id: string) => { await fetch(`/api/audit/preuves?id=${id}`, { method: "DELETE" }); charger(); };

  const parEcriture = new Map<string, Lien[]>();
  for (const l of liens) if (l.ecritureId) parEcriture.set(l.ecritureId, [...(parEcriture.get(l.ecritureId) ?? []), l]);
  const couverture = ecritures.length ? Math.round((ecritures.filter((e) => parEcriture.has(e.id)).length / ecritures.length) * 100) : 0;
  const champ = "rounded-lg border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><Link2 /> Chaque chiffre relié à sa pièce</h1>
        <p className="page-subtitle">Choisissez un compte : ses écritures les plus importantes s&apos;affichent, chacune peut être reliée au document qui la justifie. Le montant de la pièce (lu automatiquement sur les factures ou saisi) est rapproché du montant comptabilisé.</p>
      </div>
      <div className="apix-card p-4 flex flex-wrap items-center gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${champ} min-w-64`}><option value="">Dossier…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <label className="text-sm flex items-center gap-2">Compte <input value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, "").slice(0, 10))} className={`${champ} w-28`} /></label>
        <label className="text-sm flex items-center gap-2">Exercice <input value={periode} onChange={(e) => setPeriode(e.target.value.replace(/\D/g, "").slice(0, 4))} className={`${champ} w-20`} /></label>
        {chargement && <Loader2 className="animate-spin" size={18} />}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Écritures affichées", String(ecritures.length)], ["Couverture par pièces", `${couverture} %`], ["Liens concordants", `${stats.concordants} / ${stats.total}`], ["Écarts de montant", String(stats.ecarts)]].map(([k, v]) => <div key={k} className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">{k}</p><p className="mt-1 text-lg font-bold">{v}</p></div>)}
      </div>
      <div className="apix-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Libellé</th><th className="p-2 text-right">Montant</th><th className="p-2">Pièces reliées</th><th className="p-2">Relier une pièce</th></tr></thead>
          <tbody>{ecritures.map((e) => (
            <tr key={e.id} className="border-b border-border align-top">
              <td className="p-2 whitespace-nowrap">{e.date.slice(0, 10)}</td>
              <td className="p-2">{e.libelle}{e.status === "PENDING" && <span className="ml-1 text-xs text-muted-foreground">(à valider)</span>}</td>
              <td className="p-2 text-right tabular-nums">{e.sens === "C" ? "−" : ""}{f(e.montant)}</td>
              <td className="p-2 text-xs">{(parEcriture.get(e.id) ?? []).map((l) => (
                <div key={l.id} className="flex items-center gap-1">{ICONE[l.statut]}<a href={l.url} target="_blank" rel="noreferrer" className="underline truncate max-w-48">{l.document}</a><span className="text-muted-foreground">{f(l.montantPiece)}</span><button onClick={() => retirer(l.id)} className="text-[#991B1B]"><Trash2 size={12} /></button></div>
              ))}</td>
              <td className="p-2">
                <div className="flex flex-wrap items-center gap-1">
                  <select value={choix[e.id]?.documentId ?? ""} onChange={(x) => setChoix({ ...choix, [e.id]: { documentId: x.target.value, montant: choix[e.id]?.montant ?? "" } })} className={`${champ} max-w-48`}>
                    <option value="">Pièce…</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.originalName || d.fileName}</option>)}
                  </select>
                  <input placeholder="montant pièce" value={choix[e.id]?.montant ?? ""} onChange={(x) => setChoix({ ...choix, [e.id]: { documentId: choix[e.id]?.documentId ?? "", montant: x.target.value } })} className={`${champ} w-28`} />
                  <button onClick={() => relier(e)} className="p-1.5 rounded hover:bg-muted" title="Relier"><Paperclip size={15} /></button>
                </div>
              </td>
            </tr>))}
            {!ecritures.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">{clientId ? "Aucune écriture sur ce compte et cet exercice." : "Choisissez un dossier."}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SnipToSourcePage() {
  return <Suspense fallback={<Loader2 className="m-6 animate-spin" />}><Contenu /></Suspense>;
}
