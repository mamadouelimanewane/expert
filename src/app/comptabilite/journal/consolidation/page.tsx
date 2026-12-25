"use client";

import { useEffect, useState } from "react";

type Client = { id: string; companyName?: string; firstName?: string; lastName?: string };
type R = { dossiers: string[]; balance: { compte: string; intitule: string; debit: number; credit: number; solde: number }[]; eliminations: { dossier: string; compte: string; montant: number; motif: string }[]; resultat: number; ecartEliminations: number };
const f = (n: number) => (n ? n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) : "");

export default function ConsolidationPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [choix, setChoix] = useState<string[]>([]);
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [prefixes, setPrefixes] = useState("18");
  const [r, setR] = useState<R | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => { fetch("/api/clients?limit=500&isActive=true").then((x) => x.json()).then((d) => setClients(d.clients ?? [])).catch(() => {}); }, []);
  // Sociétés d'un groupe transmises par la page Multisociété (?ids=…&exercice=…).
  useEffect(() => { const u = new URLSearchParams(window.location.search); const ids = (u.get("ids") ?? "").split(",").filter((x) => /^[a-f0-9]{24}$/i.test(x)); if (ids.length) setChoix(ids); const ex = Number(u.get("exercice")); if (ex) setExercice(ex); }, []);
  const lancer = async () => {
    setErreur(null);
    const x = await fetch("/api/compta/consolidation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientIds: choix, exercice, prefixes: prefixes.split(/[\s,;]+/).filter(Boolean) }) });
    const d = await x.json().catch(() => ({}));
    if (x.ok) setR(d); else setErreur(d.error ?? "Erreur.");
  };
  const nom = (c: Client) => c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim();
  return (
    <div className="p-6 space-y-4 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Consolidation de dossiers</h1>
        <p className="text-sm text-slate-600">Balance cumulée de plusieurs sociétés d&apos;un même groupe tenues dans le journal comptable. Les comptes de liaison et les opérations avec les autres sociétés du groupe (tiers portant leur nom) sont éliminés.</p>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">{clients.map((c) => <label key={c.id} className={`px-2 py-1 rounded border ${choix.includes(c.id) ? "border-emerald-600 bg-emerald-50" : "border-slate-300"}`}><input type="checkbox" className="mr-1" checked={choix.includes(c.id)} onChange={(e) => setChoix(e.target.checked ? [...choix, c.id] : choix.filter((x) => x !== c.id))} />{nom(c)}</label>)}</div>
      <div className="flex flex-wrap gap-3 items-end text-sm">
        <label>Exercice<br /><input type="number" className="border border-slate-300 rounded px-2 py-1 w-24" value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        <label>Racines de comptes à éliminer<br /><input className="border border-slate-300 rounded px-2 py-1 w-40" value={prefixes} onChange={(e) => setPrefixes(e.target.value)} /></label>
        <button disabled={choix.length < 2} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={lancer}>Consolider</button>
      </div>
      {erreur && <p className="text-sm text-red-700">{erreur}</p>}
      {r && (
        <>
          <p className="text-sm">Résultat cumulé après éliminations : <strong>{f(r.resultat) || 0} FCFA</strong>{Math.abs(r.ecartEliminations) > 0.5 ? <span className="text-amber-700"> — les éliminations ne s&apos;équilibrent pas ({f(r.ecartEliminations)}) : opérations réciproques à rapprocher entre sociétés.</span> : " — éliminations équilibrées."}</p>
          {r.eliminations.length > 0 && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Société</th><th>Compte</th><th>Motif</th><th className="text-right">Solde éliminé</th></tr></thead><tbody>{r.eliminations.map((e, i) => <tr key={i} className="border-t border-slate-100"><td>{e.dossier}</td><td>{e.compte}</td><td>{e.motif}</td><td className="text-right">{f(e.montant)}</td></tr>)}</tbody></table>}
          <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde</th></tr></thead><tbody>{r.balance.map((b) => <tr key={b.compte} className="border-t border-slate-100"><td>{b.compte}</td><td>{b.intitule}</td><td className="text-right">{f(b.debit)}</td><td className="text-right">{f(b.credit)}</td><td className="text-right">{f(b.solde) || 0}</td></tr>)}</tbody></table>
          <p className="text-xs text-slate-500">Cumul simple : pas de retraitement des titres de participation, des minoritaires ni des marges internes sur stocks. Une consolidation réglementaire demande ces retraitements.</p>
        </>
      )}
    </div>
  );
}
