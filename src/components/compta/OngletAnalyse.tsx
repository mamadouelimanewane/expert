"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, type Message } from "./commun";

type Sig = Record<string, number>;
type Rat = Record<string, number | null>;
type D = { sig: Sig; ratios: Rat; precedent: { sig: Sig; ratios: Rat } | null; budget: { produits: number; charges: number; resultat: number } | null; commentaire: string[] };
const LIGNES_SIG: [string, string][] = [["chiffreAffaires", "Chiffre d'affaires"], ["margeCommerciale", "Marge commerciale"], ["valeurAjoutee", "Valeur ajoutée"], ["excedentBrut", "Excédent brut d'exploitation"], ["resultatExploitation", "Résultat d'exploitation"], ["resultatFinancier", "Résultat financier"], ["resultatActivitesOrdinaires", "Résultat des activités ordinaires"], ["resultatHAO", "Résultat hors activités ordinaires"], ["resultatNet", "Résultat net"]];
const LIGNES_RATIOS: [string, string, string][] = [["fondsRoulement", "Fonds de roulement", "FCFA"], ["besoinFondsRoulement", "Besoin en fonds de roulement", "FCFA"], ["tresorerieNette", "Trésorerie nette", "FCFA"], ["delaiClientsJours", "Délai de paiement des clients", "jours"], ["delaiFournisseursJours", "Délai de paiement des fournisseurs", "jours"], ["tauxMarge", "Taux de marge commerciale", "%"], ["tauxValeurAjoutee", "Valeur ajoutée / CA", "%"], ["tauxEBE", "EBE / CA", "%"], ["rentabiliteNette", "Résultat net / CA", "%"], ["rentabiliteCapitaux", "Résultat net / capitaux propres", "%"], ["endettement", "Dettes financières / capitaux propres", ""]];
const f = (v: number | null | undefined) => (v === null || v === undefined ? "—" : Math.round(v).toLocaleString("fr-FR"));
const ev = (a: number, b: number | undefined) => (b ? `${Math.round(((a - b) / Math.abs(b)) * 100)} %` : "—");

export default function OngletAnalyse({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [d, setD] = useState<D | null>(null);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/analyse?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <p className="text-sm text-slate-500">Analyse…</p>;
  return (
    <div className="space-y-4">
      <div className="rounded border border-emerald-200 bg-emerald-50/50 p-3 text-sm space-y-1"><h3 className="font-semibold">Points clés</h3><ul className="list-disc pl-5">{d.commentaire.map((c) => <li key={c}>{c}</li>)}</ul></div>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500"><th>Soldes intermédiaires de gestion</th><th className="text-right">{exercice}</th><th className="text-right">{exercice - 1}</th><th className="text-right">Évolution</th><th className="text-right">% du CA</th></tr></thead>
        <tbody>{LIGNES_SIG.map(([k, l]) => <tr key={k} className={`border-t border-slate-100 ${k === "resultatNet" || k === "excedentBrut" ? "font-semibold" : ""}`}><td>{l}</td><td className={`text-right ${d.sig[k] < 0 ? "text-red-700" : ""}`}>{f(d.sig[k])}</td><td className="text-right">{f(d.precedent?.sig[k])}</td><td className="text-right">{ev(d.sig[k], d.precedent?.sig[k])}</td><td className="text-right">{d.sig.chiffreAffaires ? `${Math.round((d.sig[k] / d.sig.chiffreAffaires) * 1000) / 10} %` : "—"}</td></tr>)}</tbody>
      </table>
      {d.budget && <p className="text-sm">Budget : produits {f(d.budget.produits)}, charges {f(d.budget.charges)}, résultat prévu {f(d.budget.resultat)} — réalisé {f(d.sig.resultatNet)} ({ev(d.sig.resultatNet, d.budget.resultat)} d&apos;écart).</p>}
      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500"><th>Ratios</th><th className="text-right">{exercice}</th><th className="text-right">{exercice - 1}</th><th /></tr></thead>
        <tbody>{LIGNES_RATIOS.map(([k, l, u]) => <tr key={k} className="border-t border-slate-100"><td>{l}</td><td className={`text-right ${(d.ratios[k] ?? 0) < 0 ? "text-red-700" : ""}`}>{k === "endettement" ? d.ratios[k] ?? "—" : f(d.ratios[k])}</td><td className="text-right">{k === "endettement" ? d.precedent?.ratios[k] ?? "—" : f(d.precedent?.ratios[k])}</td><td className="text-xs text-slate-500">{u}</td></tr>)}</tbody>
      </table>
      <p className="text-xs text-slate-500">Calculé sur les écritures validées ; soldes intermédiaires selon le SYSCOHADA révisé ; délais sur la base du taux de TVA du dossier. Chiffres provisoires tant que l&apos;exercice n&apos;est pas clôturé.</p>
    </div>
  );
}
