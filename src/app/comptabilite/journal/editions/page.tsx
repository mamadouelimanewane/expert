"use client";

import { Suspense, useEffect, useState } from "react";
import { exporterXlsx, feuillesEdition } from "@/lib/compta/export-xlsx";
import { useSearchParams } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";

// Éditions légales imprimables (Imprimer → Enregistrer au format PDF) : journaux, centralisateur,
// grand livre, balance générale à six colonnes, balance auxiliaire des tiers.
type Entete = { etablissement?: string | null; dossier: string; ninea: string | null; rccm: string | null; adresse: string | null; cabinet: string | null; exercice: number; debut: string; fin: string; du: string | null; au: string | null; editeLe: string; brouillons: number };
const TITRES: Record<string, string> = { notes: "Notes annexes et contrôles de la liasse", journal: "Journaux", centralisateur: "Journal centralisateur", "grand-livre": "Grand livre", balance: "Balance générale", brouillard: "Brouillard (écritures non validées)", "grand-livre-tiers": "Grand livre des tiers", echeancier: "Échéancier des règlements", analytique: "Balance analytique", immobilisations: "Registre des immobilisations", tiers: "Balance auxiliaire des tiers" };
const GENERIQUES = new Set(["brouillard", "grand-livre-tiers", "echeancier", "analytique", "immobilisations"]);
const n = (v: number) => (v ? v.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : "");
const dt = (s: string) => new Date(s).toLocaleDateString("fr-FR", { timeZone: "UTC" });
const th = "border-b border-black text-left px-1 py-0.5 font-semibold";
const td = "px-1 py-0.5 align-top";
const tdr = `${td} text-right tabular-nums`;

function Editions() {
  const q = useSearchParams();
  const etat = q.get("etat") ?? "balance";
  const [d, setD] = useState<Record<string, unknown> & { entete?: Entete; error?: string } | null>(null);
  useEffect(() => { if (!q.get("clientId")) return; fetch(`/api/compta/editions?${q.toString()}`).then((r) => r.json()).then(setD).catch(() => setD({ error: "Chargement impossible." })); }, [q]);
  if (!q.get("clientId")) return <p className="p-6 text-sm">Choisissez un dossier dans le <a className="underline text-blue-700" href="/comptabilite/journal">journal comptable</a>, puis ouvrez l&apos;onglet Éditions : cette page imprime les éditions légales d&apos;un dossier précis.</p>;
  if (!d) return <LoadingState />;
  if (d.error || !d.entete) return <p className="p-6 text-sm text-red-700">{d.error ?? "Erreur."}</p>;
  const e = d.entete;
  return (
    <div className="bg-white text-black text-[10px] leading-tight max-w-[287mm] mx-auto">
      <style>{`@page { size: A4 ${etat === "balance" || etat === "grand-livre" || etat === "journal" || etat === "brouillard" || etat === "grand-livre-tiers" || etat === "immobilisations" ? "landscape" : "portrait"}; margin: 10mm; } thead { display: table-header-group; } tr { page-break-inside: avoid; }`}</style>
      <div className="no-print print:hidden mb-3 flex gap-2 items-center text-sm">
        <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => window.print()}>Imprimer / enregistrer en PDF</button>
        {feuillesEdition(etat, d).length > 0 && <button className="px-3 py-1.5 rounded border border-slate-400" onClick={() => void exporterXlsx(`${etat} ${e.dossier} ${e.exercice}.xlsx`, feuillesEdition(etat, d))}>Exporter en Excel</button>}
        {e.brouillons > 0 && etat !== "brouillard" && <span className="text-amber-700">{e.brouillons} écriture(s) en brouillon ne figurent pas dans cette édition.</span>}
      </div>
      <header className="flex justify-between border-b-2 border-black pb-1 mb-2">
        <div><div className="text-sm font-bold">{e.dossier}{e.etablissement && ` — ${e.etablissement}`}</div><div>{[e.ninea && `NINEA ${e.ninea}`, e.rccm && `RCCM ${e.rccm}`, e.adresse].filter(Boolean).join(" · ")}</div></div>
        <div className="text-center"><div className="text-base font-bold uppercase">{TITRES[etat] ?? "Édition"}</div><div>Exercice {e.exercice} : du {dt(e.debut)} au {dt(e.fin)}{(e.du || e.au) && ` — période du ${e.du ? dt(e.du) : "début"} au ${e.au ? dt(e.au) : "fin"}`}</div></div>
        <div className="text-right"><div>{e.cabinet}</div><div>Édité le {new Date(e.editeLe).toLocaleString("fr-FR")}</div><div>{etat === "brouillard" ? "Écritures en brouillon" : "Écritures validées"}</div></div>
      </header>

      {etat === "journal" && (d.journaux as { journal: string; debit: number; credit: number; ecritures: { id: string; numero: number; date: string; piece: string | null; libelle: string; lignes: { compte: string; libelle: string; debit: number; credit: number }[] }[] }[]).map((j) => (
        <section key={j.journal} className="mb-4">
          <h2 className="font-bold text-xs mb-1">Journal {j.journal}</h2>
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>N°</th><th className={th}>Date</th><th className={th}>Pièce</th><th className={th}>Compte</th><th className={th}>Libellé</th><th className={`${th} text-right`}>Débit</th><th className={`${th} text-right`}>Crédit</th></tr></thead>
            <tbody>
              {j.ecritures.map((x) => x.lignes.map((l, i) => (
                <tr key={`${x.id}-${i}`} className={i === 0 ? "border-t border-gray-300" : ""}><td className={td}>{i === 0 ? `${j.journal}${String(x.numero).padStart(6, "0")}` : ""}</td><td className={td}>{i === 0 ? dt(x.date) : ""}</td><td className={td}>{i === 0 ? x.piece : ""}</td><td className={td}>{l.compte}</td><td className={td}>{l.libelle}</td><td className={tdr}>{n(l.debit)}</td><td className={tdr}>{n(l.credit)}</td></tr>
              )))}
              <tr className="border-t-2 border-black font-bold"><td className={td} colSpan={5}>Total journal {j.journal}</td><td className={tdr}>{n(j.debit)}</td><td className={tdr}>{n(j.credit)}</td></tr>
            </tbody>
          </table>
        </section>
      ))}

      {etat === "centralisateur" && (
        <table className="w-full border-collapse">
          <thead><tr><th className={th}>Journal</th><th className={th}>Mois</th><th className={`${th} text-right`}>Débit</th><th className={`${th} text-right`}>Crédit</th></tr></thead>
          <tbody>
            {(d.centralisateur as { journal: string; mois: string; debit: number; credit: number }[]).map((x) => <tr key={`${x.journal}-${x.mois}`} className="border-t border-gray-200"><td className={td}>{x.journal}</td><td className={td}>{x.mois}</td><td className={tdr}>{n(x.debit)}</td><td className={tdr}>{n(x.credit)}</td></tr>)}
            <tr className="border-t-2 border-black font-bold"><td className={td} colSpan={2}>Total</td><td className={tdr}>{n((d.centralisateur as { debit: number }[]).reduce((s, x) => s + x.debit, 0))}</td><td className={tdr}>{n((d.centralisateur as { credit: number }[]).reduce((s, x) => s + x.credit, 0))}</td></tr>
          </tbody>
        </table>
      )}

      {etat === "grand-livre" && (d.comptes as { compte: string; intitule: string; debit: number; credit: number; solde: number; mouvements: { date: string; journal: string; numero: number | null; piece: string | null; libelle: string; debit: number; credit: number; lettrage: string | null; solde: number }[] }[]).map((c) => (
        <section key={c.compte} className="mb-3">
          <h2 className="font-bold">{c.compte} {c.intitule}</h2>
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Date</th><th className={th}>Écriture</th><th className={th}>Pièce</th><th className={th}>Libellé</th><th className={th}>Let.</th><th className={`${th} text-right`}>Débit</th><th className={`${th} text-right`}>Crédit</th><th className={`${th} text-right`}>Solde</th></tr></thead>
            <tbody>
              {c.mouvements.map((m, i) => <tr key={i}><td className={td}>{dt(m.date)}</td><td className={td}>{m.journal}{m.numero ?? ""}</td><td className={td}>{m.piece}</td><td className={td}>{m.libelle}</td><td className={td}>{m.lettrage}</td><td className={tdr}>{n(m.debit)}</td><td className={tdr}>{n(m.credit)}</td><td className={tdr}>{n(m.solde) || "0"}</td></tr>)}
              <tr className="border-t border-black font-bold"><td className={td} colSpan={5}>Total {c.compte}</td><td className={tdr}>{n(c.debit)}</td><td className={tdr}>{n(c.credit)}</td><td className={tdr}>{n(c.solde) || "0"}</td></tr>
            </tbody>
          </table>
        </section>
      ))}

      {etat === "balance" && (() => {
        type T = { ouvertureDebit: number; ouvertureCredit: number; mouvementDebit: number; mouvementCredit: number; soldeDebit: number; soldeCredit: number };
        const b = d.balance as { classes: { classe: string; lignes: (T & { compte: string; intitule: string })[]; total: T }[]; total: T };
        const cols = (t: T) => <><td className={tdr}>{n(t.ouvertureDebit)}</td><td className={tdr}>{n(t.ouvertureCredit)}</td><td className={tdr}>{n(t.mouvementDebit)}</td><td className={tdr}>{n(t.mouvementCredit)}</td><td className={tdr}>{n(t.soldeDebit)}</td><td className={tdr}>{n(t.soldeCredit)}</td></>;
        return (
          <table className="w-full border-collapse">
            <thead>
              <tr><th className={th} rowSpan={2}>Compte</th><th className={th} rowSpan={2}>Intitulé</th><th className={`${th} text-center`} colSpan={2}>Soldes d&apos;ouverture</th><th className={`${th} text-center`} colSpan={2}>Mouvements</th><th className={`${th} text-center`} colSpan={2}>Soldes de clôture</th></tr>
              <tr>{["Débit", "Crédit", "Débit", "Crédit", "Débit", "Crédit"].map((x, i) => <th key={i} className={`${th} text-right`}>{x}</th>)}</tr>
            </thead>
            <tbody>
              {b.classes.map((c) => [
                ...c.lignes.map((l) => <tr key={l.compte}><td className={td}>{l.compte}</td><td className={td}>{l.intitule}</td>{cols(l)}</tr>),
                <tr key={`t${c.classe}`} className="border-t border-black font-semibold bg-gray-50"><td className={td} colSpan={2}>Total classe {c.classe}</td>{cols(c.total)}</tr>,
              ])}
              <tr className="border-t-2 border-black font-bold"><td className={td} colSpan={2}>Total général</td>{cols(b.total)}</tr>
            </tbody>
          </table>
        );
      })()}

      {etat === "tiers" && (
        <table className="w-full border-collapse">
          <thead><tr><th className={th}>Code</th><th className={th}>Tiers</th><th className={th}>Compte</th><th className={`${th} text-right`}>Débit</th><th className={`${th} text-right`}>Crédit</th><th className={`${th} text-right`}>Solde débiteur</th><th className={`${th} text-right`}>Solde créditeur</th></tr></thead>
          <tbody>{(d.tiers as { id: string; code: string; nom: string; compteCollectif: string; debit: number; credit: number; soldeDebit: number; soldeCredit: number }[]).map((t) => <tr key={t.id} className="border-t border-gray-200"><td className={td}>{t.code}</td><td className={td}>{t.nom}</td><td className={td}>{t.compteCollectif}</td><td className={tdr}>{n(t.debit)}</td><td className={tdr}>{n(t.credit)}</td><td className={tdr}>{n(t.soldeDebit)}</td><td className={tdr}>{n(t.soldeCredit)}</td></tr>)}</tbody>
        </table>
      )}
      {etat === "notes" && (() => {
        type M = { compte: string; intitule: string; debut: number; augmentations: number; diminutions: number; fin: number };
        const no = d.notes as { immobilisations: M[]; amortissements: M[]; provisions: M[]; echeances: { creances: { moinsUnAn: number; plusUnAn: number }; dettes: { moinsUnAn: number; plusUnAn: number }; emprunts: number } };
        const tableau = (titre: string, lignes: M[], aug: string, dim: string) => (
          <section className="mb-4"><h2 className="font-bold text-xs mb-1">{titre}</h2>
            <table className="w-full border-collapse"><thead><tr><th className={th}>Compte</th><th className={th}>Intitulé</th><th className={`${th} text-right`}>Début</th><th className={`${th} text-right`}>{aug}</th><th className={`${th} text-right`}>{dim}</th><th className={`${th} text-right`}>Fin</th></tr></thead>
              <tbody>{lignes.map((l) => <tr key={l.compte}><td className={td}>{l.compte}</td><td className={td}>{l.intitule}</td><td className={tdr}>{n2(l.debut)}</td><td className={tdr}>{n2(l.augmentations)}</td><td className={tdr}>{n2(l.diminutions)}</td><td className={tdr}>{n2(l.fin)}</td></tr>)}
                {!lignes.length && <tr><td className={td} colSpan={6}>Néant.</td></tr>}</tbody></table></section>
        );
        const n2 = (v: number) => n(v) || "0";
        return (
          <>
            <section className="mb-4"><h2 className="font-bold text-xs mb-1">Contrôles avant dépôt</h2>
              <ul>{(d.controles as { titre: string; ok: boolean; detail: string }[]).map((c) => <li key={c.titre}>{c.ok ? "✓" : "✗"} <strong>{c.titre}</strong> — {c.detail}</li>)}</ul></section>
            {tableau("Immobilisations (mouvements de l'exercice)", no.immobilisations, "Augmentations", "Diminutions")}
            {tableau("Amortissements", no.amortissements, "Dotations", "Reprises")}
            {tableau("Provisions et dépréciations", no.provisions, "Dotations", "Reprises")}
            <section><h2 className="font-bold text-xs mb-1">Échéances des créances et des dettes (non lettrées)</h2>
              <table className="w-full border-collapse"><thead><tr><th className={th} /><th className={`${th} text-right`}>À un an au plus</th><th className={`${th} text-right`}>À plus d&apos;un an</th></tr></thead>
                <tbody><tr><td className={td}>Créances</td><td className={tdr}>{n2(no.echeances.creances.moinsUnAn)}</td><td className={tdr}>{n2(no.echeances.creances.plusUnAn)}</td></tr><tr><td className={td}>Dettes</td><td className={tdr}>{n2(no.echeances.dettes.moinsUnAn)}</td><td className={tdr}>{n2(no.echeances.dettes.plusUnAn)}</td></tr><tr><td className={td}>Emprunts (16), échéancier à préciser</td><td className={tdr} /><td className={tdr}>{n2(no.echeances.emprunts)}</td></tr></tbody></table></section>
          </>
        );
      })()}

      {GENERIQUES.has(etat) && feuillesEdition(etat, d).map((f) => (
        <section key={f.nom} className="mb-4">
          <h2 className="font-bold text-xs mb-1">{f.nom}</h2>
          {f.lignes.length <= 1 ? <p>Aucune donnée pour cette période.</p> : (
            <table className="w-full border-collapse">
              <thead><tr>{f.lignes[0].map((c, i) => <th key={i} className={th}>{c}</th>)}</tr></thead>
              <tbody>{f.lignes.slice(1).map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className={typeof c === "number" ? tdr : td}>{typeof c === "number" ? n(c) : c}</td>)}</tr>)}</tbody>
            </table>
          )}
        </section>
      ))}

      <footer className="mt-3 pt-1 border-t border-black text-[10px] text-gray-600">Édition établie à partir des écritures validées et numérotées du journal ; les écritures validées sont intangibles (correction par contrepassation).</footer>
    </div>
  );
}

export default function EditionsPage() {
  return <Suspense fallback={<LoadingState />}><Editions /></Suspense>;
}
