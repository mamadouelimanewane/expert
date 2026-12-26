"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { calculerBusinessPlan, type Annee, type Hypotheses } from "@/lib/conseil/business-plan";
import { SECTIONS_BP } from "@/lib/conseil/business-plan-schema";

type Projet = { nom: string; secteur: string | null; pays: string; description: string | null; porteur: { nom?: string } | null; client: { nom: string } | null; hypotheses: Hypotheses; redaction: Record<string, string> | null };
const fmt = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));

function Tableau({ annees, lignes }: { annees: Annee[]; lignes: [string, keyof Annee, boolean?][] }) {
  return (
    <table className="w-full border-collapse text-[11px] tabular-nums">
      <thead><tr className="border-b border-slate-400"><th className="p-1 text-left" />{annees.map((a) => <th key={a.annee} className="p-1 text-right">{a.libelle}</th>)}</tr></thead>
      <tbody>{lignes.map(([l, c, g]) => <tr key={String(c)} className={`border-b border-slate-200 ${g ? "font-bold" : ""}`}><td className="p-1">{l}</td>{annees.map((a) => <td key={a.annee} className="p-1 text-right">{c === "dscr" ? (a[c] ?? "—") : fmt(a[c] as number | null)}</td>)}</tr>)}</tbody>
    </table>
  );
}

// Business plan imprimable (Imprimer → Enregistrer en PDF) : sections rédigées puis plan financier.
export default function DocumentBusinessPlan() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<Projet | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/conseil/projets/${id}`).then(async (r) => { const x = await r.json(); if (!r.ok) throw new Error(x.error); setP(x.projet); }).catch((e) => setErreur(e.message || "Chargement impossible."));
  }, [id]);
  if (!p) return <main className="p-8 text-sm text-slate-500">{erreur ?? "Chargement…"}</main>;
  const res = calculerBusinessPlan(p.hypotheses);
  const red = p.redaction ?? {};
  const pour = p.client?.nom ?? p.porteur?.nom ?? "";
  const pi = res.planInitial, i = res.indicateurs;
  return (
    <main className="mx-auto max-w-4xl bg-white p-8 text-slate-900 print:p-0">
      <div className="mb-6 flex gap-2 print:hidden">
        <Link href={`/conseil/projets/${id}`} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><ArrowLeft className="h-4 w-4" />Retour au projet</Link>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"><Printer className="h-4 w-4" />Imprimer ou enregistrer en PDF</button>
      </div>
      <section className="flex min-h-[60vh] flex-col justify-center border-b pb-10 print:min-h-[90vh] print:break-after-page">
        <p className="text-sm uppercase tracking-widest text-slate-500">Business plan</p>
        <h1 className="mt-2 text-4xl font-bold">{p.nom}</h1>
        {p.secteur && <p className="mt-2 text-lg">{p.secteur}</p>}
        <p className="mt-6 text-sm">{pour}{pour ? " · " : ""}{p.hypotheses.general.pays} · horizon {p.hypotheses.general.duree} ans à partir de {p.hypotheses.general.anneeDebut}</p>
        {p.description && <p className="mt-4 max-w-2xl text-sm text-slate-600">{p.description}</p>}
      </section>
      {SECTIONS_BP.map((s, k) => (
        <section key={s.cle} className="mt-8 break-inside-avoid-page">
          <h2 className="mb-2 text-xl font-bold">{k + 1}. {s.titre}</h2>
          {red[s.cle]?.trim() ? red[s.cle].split(/\n{2,}/).map((para, j) => <p key={j} className="mb-2 whitespace-pre-line text-sm leading-relaxed">{para}</p>) : <p className="text-sm italic text-slate-400">[À rédiger]</p>}
        </section>
      ))}
      <section className="mt-10 print:break-before-page">
        <h2 className="mb-3 text-xl font-bold">{SECTIONS_BP.length + 1}. Plan financier</h2>
        <h3 className="mb-1 font-semibold">Plan de financement de démarrage</h3>
        <div className="grid grid-cols-2 gap-6 text-[11px]">
          {([["Emplois", pi.emplois, pi.totalEmplois], ["Ressources", pi.ressources, pi.totalRessources]] as const).map(([t, l, tot]) => (
            <table key={t} className="w-full tabular-nums"><thead><tr className="border-b border-slate-400"><th className="p-1 text-left">{t}</th><th /></tr></thead><tbody>
              {l.map((x, j) => <tr key={j} className="border-b border-slate-200"><td className="p-1">{x.libelle}</td><td className="p-1 text-right">{fmt(x.montant)}</td></tr>)}
              <tr className="font-bold"><td className="p-1">Total</td><td className="p-1 text-right">{fmt(tot)}</td></tr></tbody></table>
          ))}
        </div>
        <h3 className="mb-1 mt-5 font-semibold">Compte de résultat prévisionnel</h3>
        <Tableau annees={res.annees.slice(1)} lignes={[["Chiffre d'affaires", "ca", true], ["Coûts variables", "coutVariable"], ["Marge brute", "margeBrute"], ["Charges externes", "externes"], ["Impôts et taxes", "impotsTaxes"], ["Charges de personnel", "personnel"], ["Excédent brut d'exploitation", "ebe", true], ["Dotations aux amortissements", "dotations"], ["Charges financières", "interets"], ["Impôt sur le résultat", "impot"], ["Résultat net", "resultatNet", true], ["Capacité d'autofinancement", "caf"], ["Seuil de rentabilité", "seuilRentabilite"]]} />
        <h3 className="mb-1 mt-5 font-semibold">Plan de financement et trésorerie</h3>
        <Tableau annees={res.annees} lignes={[["Capacité d'autofinancement", "caf"], ["Apports", "apports"], ["Emprunts", "emprunts"], ["Subventions", "subventions"], ["Investissements", "investissements"], ["Variation du BFR", "variationBfr"], ["Remboursements", "remboursements"], ["Trésorerie de fin d'année", "tresorerie", true], ["Couverture de la dette", "dscr"]]} />
        <h3 className="mb-1 mt-5 font-semibold">Bilan prévisionnel</h3>
        <Tableau annees={res.annees} lignes={[["Immobilisations nettes", "immobilisationsNettes"], ["Stocks", "stocks"], ["Clients", "clients"], ["Trésorerie", "tresorerieActif"], ["Total actif", "totalActif", true], ["Capitaux propres", "capitauxPropres"], ["Subventions", "subventionsNettes"], ["Emprunts", "dettesFinancieres"], ["Fournisseurs", "fournisseurs"], ["Découvert", "decouvert"], ["Total passif", "totalPassif", true]]} />
        <h3 className="mb-1 mt-5 font-semibold">Indicateurs</h3>
        <ul className="text-sm">
          <li>VAN du projet ({p.hypotheses.general.tauxActualisation} %) : {fmt(i.van)}</li>
          <li>TRI du projet : {i.triProjet == null ? "non calculable" : `${i.triProjet} %`}</li>
          <li>Délai de récupération : {i.delaiRecuperation == null ? "au-delà de l'horizon" : `${i.delaiRecuperation} ans`}</li>
          <li>Couverture minimale de la dette : {i.dscrMin ?? "sans emprunt"}</li>
        </ul>
        <p className="mt-6 text-[10px] text-slate-500">Prévisions établies à partir d&apos;hypothèses : elles ne constituent ni une garantie de résultat ni un engagement de financement.</p>
      </section>
    </main>
  );
}
