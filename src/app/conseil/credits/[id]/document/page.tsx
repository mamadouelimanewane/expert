"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import type { CalculDossier } from "@/lib/conseil/dossier-credit-serveur";

type Dossier = { nom: string; pays: string; banque: string | null; objet: string; description: string | null; montant: number; dureeMois: number; tauxAnnuel: number; differeMois: number; apport: number; coutProjet: number; garanties: { nature: string; description: string; valeur: number }[] | null; pieces: Record<string, string> | null; redaction: Record<string, string> | null };
const fmt = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
const nomMois = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const Paragraphes = ({ texte, vide }: { texte?: string; vide: string }) => texte?.trim() ? <>{texte.split(/\n{2,}/).map((p, i) => <p key={i} className="mb-2 whitespace-pre-line text-sm leading-relaxed">{p}</p>)}</> : <p className="text-sm italic text-slate-400">{vide}</p>;

// Dossier de crédit imprimable (Imprimer → Enregistrer en PDF).
export default function DocumentDossierCredit() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Dossier | null>(null);
  const [c, setC] = useState<CalculDossier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/conseil/credits/${id}`).then(async (r) => { const x = await r.json(); if (!r.ok) throw new Error(x.error); setD(x.dossier); setC(x.calcul); }).catch((e) => setErreur(e.message || "Chargement impossible."));
  }, [id]);
  if (!d || !c) return <main className="p-8 text-sm text-slate-500">{erreur ?? "Chargement…"}</main>;
  const s = c.stats, k = c.capacite, g = d.garanties ?? [];
  const besoin = d.coutProjet || d.montant + d.apport;
  return (
    <main className="mx-auto max-w-4xl bg-white p-8 text-slate-900 print:p-0">
      <div className="mb-6 flex gap-2 print:hidden">
        <Link href={`/conseil/credits/${id}`} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><ArrowLeft className="h-4 w-4" />Retour au dossier</Link>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"><Printer className="h-4 w-4" />Imprimer ou enregistrer en PDF</button>
      </div>

      <section className="print:break-after-page">
        <h1 className="mb-4 text-xl font-bold">Demande de crédit — {d.nom}</h1>
        <Paragraphes texte={d.redaction?.lettre} vide="[Lettre de demande à rédiger dans le dossier]" />
      </section>

      <section className="mt-8 print:mt-0 print:break-after-page">
        <h2 className="mb-3 text-xl font-bold">Fiche de synthèse</h2>
        <table className="mb-4 w-full text-sm"><tbody>
          {[["Entreprise", d.nom], ["Pays", d.pays], ["Banque", d.banque ?? "—"], ["Objet", d.objet || "—"], ["Montant demandé", `${fmt(d.montant)} sur ${d.dureeMois} mois${d.differeMois ? ` (différé ${d.differeMois} mois)` : ""}, taux ${d.tauxAnnuel} %`], ["Échéance estimée", `${fmt(k.echeance)} par mois`]].map(([l, v]) => <tr key={l} className="border-b border-slate-200"><td className="w-1/3 p-1 font-semibold">{l}</td><td className="p-1">{v}</td></tr>)}
        </tbody></table>
        <h3 className="mb-1 font-semibold">Plan de financement</h3>
        <table className="mb-4 w-full text-sm tabular-nums"><tbody>
          <tr className="border-b border-slate-200"><td className="p-1">Coût du projet</td><td className="p-1 text-right">{fmt(besoin)}</td></tr>
          <tr className="border-b border-slate-200"><td className="p-1">Apport personnel</td><td className="p-1 text-right">{fmt(d.apport)}{k.apportPct != null ? ` (${k.apportPct} %)` : ""}</td></tr>
          <tr className="border-b border-slate-200"><td className="p-1">Crédit sollicité</td><td className="p-1 text-right">{fmt(d.montant)}</td></tr>
        </tbody></table>
        <h3 className="mb-1 font-semibold">Activité des douze derniers mois (trésorerie réelle)</h3>
        <table className="mb-2 w-full text-[11px] tabular-nums">
          <thead><tr className="border-b border-slate-400"><th className="p-1 text-left">Mois</th><th className="p-1 text-right">Encaissements</th><th className="p-1 text-right">Décaissements</th><th className="p-1 text-right">Excédent</th><th className="p-1 text-right">Échéances en cours</th></tr></thead>
          <tbody>{c.mois.map((m) => <tr key={m.mois} className="border-b border-slate-100"><td className="p-1">{nomMois(m.mois)}</td><td className="p-1 text-right">{fmt(m.encaissements)}</td><td className="p-1 text-right">{fmt(m.decaissements)}</td><td className="p-1 text-right">{fmt(m.excedent)}</td><td className="p-1 text-right">{m.echeances ? fmt(m.echeances) : "—"}</td></tr>)}
            <tr className="font-bold"><td className="p-1">Moyenne mensuelle</td><td className="p-1 text-right">{fmt(s.encaissementsMoyens)}</td><td /><td className="p-1 text-right">{fmt(s.excedentMoyen)}</td><td className="p-1 text-right">{fmt(s.echeancesExistantes)}</td></tr></tbody>
        </table>
        <h3 className="mb-1 mt-4 font-semibold">Capacité de remboursement</h3>
        <ul className="mb-4 text-sm">
          <li>Excédent mensuel retenu (prudent) : {fmt(s.excedentRetenu)}</li>
          <li>Échéance supportable pour une couverture de {k.couvertureCible} : {fmt(k.echeanceSupportable)} par mois</li>
          <li>Montant prudent sur {d.dureeMois} mois : {fmt(k.montantMax)}</li>
          <li>Couverture de la demande : {k.couverture ?? "—"}</li>
        </ul>
        <h3 className="mb-1 font-semibold">Garanties proposées</h3>
        {g.length ? <ul className="mb-4 text-sm">{g.map((x, i) => <li key={i}>{x.nature}{x.description ? ` — ${x.description}` : ""}{x.valeur ? ` : ${fmt(x.valeur)}` : ""}</li>)}</ul> : <p className="mb-4 text-sm italic text-slate-400">Aucune garantie renseignée.</p>}
        {d.redaction?.synthese?.trim() && <><h3 className="mb-1 font-semibold">Commentaire</h3><Paragraphes texte={d.redaction.synthese} vide="" /></>}
      </section>

      {c.tableau && <section className="mt-8 print:mt-0 print:break-after-page">
        <h2 className="mb-3 text-xl font-bold">Tableau de remboursement prévisionnel</h2>
        <p className="mb-2 text-sm">Total des intérêts : {fmt(c.tableau.totalInterets)} — coût total remboursé : {fmt(c.tableau.coutTotal)}.</p>
        <table className="w-full text-[10px] tabular-nums">
          <thead><tr className="border-b border-slate-400"><th className="p-0.5 text-left">Mois</th><th className="p-0.5 text-right">Échéance</th><th className="p-0.5 text-right">Intérêts</th><th className="p-0.5 text-right">Capital</th><th className="p-0.5 text-right">Restant dû</th></tr></thead>
          <tbody>{c.tableau.lignes.map((l) => <tr key={l.mois} className="border-b border-slate-100"><td className="p-0.5">{l.mois}</td><td className="p-0.5 text-right">{fmt(l.echeance)}</td><td className="p-0.5 text-right">{fmt(l.interets)}</td><td className="p-0.5 text-right">{fmt(l.capital)}</td><td className="p-0.5 text-right">{fmt(l.restant)}</td></tr>)}</tbody>
        </table>
        <p className="mt-2 text-[10px] text-slate-500">Calcul indicatif à échéances constantes ; le tableau définitif est celui de la banque.</p>
      </section>}

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-bold">Pièces jointes</h2>
        <ul className="text-sm">{c.pieces.map((p) => { const e = d.pieces?.[p.cle]; return <li key={p.cle}>{e === "RECU" ? "☑" : e === "SANS_OBJET" ? "—" : "☐"} {p.libelle}</li>; })}</ul>
      </section>
    </main>
  );
}
