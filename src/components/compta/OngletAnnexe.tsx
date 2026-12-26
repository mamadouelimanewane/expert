"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { appelApi, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";
import type { Note } from "@/lib/compta/annexe-syscohada";

type Poste = { libelle: string; ouverture: number; affectation: number; autres: number; resultat: number; cloture: number };
type Donnees = { exercice: number; notes: Note[]; textes: Record<string, string>; capitauxPropres: { postes: Poste[]; total: Poste; resultatExercice: number }; engagements: { donnes: { libelle: string; montant: number }[]; recus: { libelle: string; montant: number }[]; totalDonnes: number; totalRecus: number }; comparatif: boolean; ecritures: number };

const pct = (v: number | null) => (v === null ? "" : `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR")} %`);

/** Notes annexes SYSCOHADA révisé et tableau de variation des capitaux propres de l'exercice. */
export default function OngletAnnexe({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [filtre, setFiltre] = useState<"toutes" | "remplies" | "a-rediger">("toutes");
  const [brouillons, setBrouillons] = useState<Record<string, string>>({});
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/annexe?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) { setD(r); setBrouillons(r.textes ?? {}); } }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);

  const enregistrer = async (numero: string) => {
    const r = await appelApi("/api/compta/annexe", signaler, { method: "PUT", body: JSON.stringify({ clientId, exercice, numero, texte: brouillons[numero] ?? "" }) });
    if (r) signaler({ ok: true, texte: `Note ${numero} enregistrée.` });
  };

  const notes = useMemo(() => {
    if (!d) return [];
    return d.notes.filter((n) => {
      const vide = n.type === "calculee" ? n.lignes.every((l) => !l.n && !l.n1) : n.type === "tableau" ? n.lignes.every((l) => l.valeurs.every((v) => !v)) : !(d.textes[n.numero] ?? "").trim();
      return filtre === "toutes" ? true : filtre === "remplies" ? !vide : vide;
    });
  }, [d, filtre]);

  if (!d) return <p className="text-sm text-slate-500">Chargement de l&apos;annexe…</p>;
  const cp = d.capitauxPropres;
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="max-w-3xl text-xs text-slate-600">Notes de l&apos;annexe SYSCOHADA révisé calculées depuis les écritures validées de {d.exercice}{d.comparatif ? `, avec le comparatif ${d.exercice - 1}` : ""}. Les notes déclaratives se rédigent ici et sont conservées par exercice. Numérotation et modèles à valider par l&apos;expert-comptable signataire.</p>
        <div className="flex items-center gap-2">
          <select value={filtre} onChange={(e) => setFiltre(e.target.value as typeof filtre)} className="rounded border border-slate-300 px-2 py-1 text-xs" aria-label="Filtrer les notes"><option value="toutes">Toutes les notes</option><option value="remplies">Notes non vides</option><option value="a-rediger">Notes vides ou à rédiger</option></select>
          <button type="button" onClick={() => window.print()} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold">Imprimer l&apos;annexe</button>
          <button type="button" onClick={() => void exporterXlsx(`Annexe ${d.exercice}.xlsx`, [
            { nom: "Capitaux propres", lignes: [["Poste", "Ouverture", "Affectation du résultat", "Autres mouvements", "Résultat de l'exercice", "Clôture"], ...[...cp.postes, cp.total].map((p) => [p.libelle, p.ouverture, p.affectation, p.autres, p.resultat, p.cloture])] },
            { nom: "Notes", lignes: d.notes.flatMap((n) => {
              const tete: (string | number | null)[][] = [[`Note ${n.numero}`, n.titre]];
              const corps: (string | number | null)[][] = n.type === "calculee" ? [["", "Libellé", String(d.exercice), String(d.exercice - 1), "Variation %"], ...[...n.lignes, n.total].map((l) => ["", l.libelle, l.n, l.n1, l.variation])] : n.type === "tableau" ? [["", "Libellé", ...n.colonnes], ...n.lignes.map((l) => ["", l.libelle, ...l.valeurs])] : [];
              const texte = d.textes[n.numero];
              return [...tete, ...corps, ...(texte ? [["", texte]] : []), []];
            }) },
          ])} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold">Exporter en Excel</button>
        </div>
      </div>
      {!d.ecritures && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">Aucune écriture validée sur {d.exercice} : les notes calculées sont vides.</p>}

      <section className="rounded border border-slate-200 p-3">
        <h3 className="mb-2 font-semibold">Tableau de variation des capitaux propres {d.exercice}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th>Poste</th><th className="text-right">Ouverture</th><th className="text-right">Affectation du résultat {d.exercice - 1}</th><th className="text-right">Autres mouvements</th><th className="text-right">Résultat {d.exercice}</th><th className="text-right">Clôture</th></tr></thead>
            <tbody>{[...cp.postes, cp.total].map((p, i) => (
              <tr key={p.libelle} className={`border-t border-slate-100 ${i === cp.postes.length ? "font-bold" : ""}`}><td>{p.libelle}</td><td className="text-right">{fmt(p.ouverture)}</td><td className="text-right">{fmt(p.affectation)}</td><td className="text-right">{fmt(p.autres)}</td><td className="text-right">{fmt(p.resultat)}</td><td className="text-right">{fmt(p.cloture)}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Résultat de l&apos;exercice calculé depuis les classes 6, 7 et 8 tant que le compte 13 n&apos;est pas soldé. L&apos;affectation du résultat précédent se passe dans l&apos;onglet Clôture.</p>
      </section>

      {notes.map((n) => (
        <section key={n.numero} className="break-inside-avoid rounded border border-slate-200 p-3">
          <h3 className="mb-2 font-semibold">Note {n.numero} — {n.titre}</h3>
          {n.type === "calculee" && (
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500"><th>Libellé</th><th className="text-right">{d.exercice}</th>{d.comparatif && <><th className="text-right">{d.exercice - 1}</th><th className="text-right">Variation</th></>}</tr></thead>
              <tbody>{[...n.lignes, n.total].map((l, i) => (
                <tr key={l.libelle + i} className={`border-t border-slate-100 ${i === n.lignes.length ? "font-bold" : ""}`}><td>{l.libelle}</td><td className="text-right">{fmt(l.n)}</td>{d.comparatif && <><td className="text-right">{fmt(l.n1 ?? 0)}</td><td className="text-right text-slate-500">{pct(l.variation)}</td></>}</tr>
              ))}</tbody>
            </table>
          )}
          {n.type === "tableau" && (
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500"><th>Libellé</th>{n.colonnes.map((c) => <th key={c} className="text-right">{c}</th>)}</tr></thead>
              <tbody>{n.lignes.map((l) => <tr key={l.libelle} className="border-t border-slate-100"><td>{l.libelle}</td>{l.valeurs.map((v, j) => <td key={j} className="text-right">{fmt(v)}</td>)}</tr>)}</tbody>
            </table>
          )}
          {"commentaire" in n && n.commentaire && <p className="mt-1 text-[11px] text-slate-500">{n.commentaire}</p>}
          {n.type === "declarative" && <p className="mb-1 text-[11px] text-slate-500">{n.aide}</p>}
          <div className="mt-2 print:hidden">
            <textarea value={brouillons[n.numero] ?? ""} onChange={(e) => setBrouillons({ ...brouillons, [n.numero]: e.target.value })} rows={n.type === "declarative" ? 4 : 2} placeholder={n.type === "declarative" ? "Rédigez la note…" : "Commentaire (facultatif)"} className="w-full rounded border border-slate-300 px-2 py-1 text-xs" aria-label={`Texte de la note ${n.numero}`} />
            {(brouillons[n.numero] ?? "") !== (d.textes[n.numero] ?? "") && <button type="button" onClick={async () => { await enregistrer(n.numero); setD({ ...d, textes: { ...d.textes, [n.numero]: brouillons[n.numero] ?? "" } }); }} className="mt-1 rounded bg-slate-800 px-3 py-1 text-xs text-white">Enregistrer la note {n.numero}</button>}
          </div>
          {(d.textes[n.numero] ?? "").trim() && <p className="mt-2 hidden whitespace-pre-wrap text-xs print:block">{d.textes[n.numero]}</p>}
        </section>
      ))}

      <section className="rounded border border-slate-200 p-3">
        <h3 className="mb-2 font-semibold">Engagements hors bilan (synthèse)</h3>
        {!d.engagements.donnes.length && !d.engagements.recus.length ? <p className="text-xs text-slate-500">Aucun engagement en cours. Le registre se tient dans l&apos;onglet « Provisions, engagements & impôt ».</p> : (
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div><p className="font-semibold">Donnés · {fmt(d.engagements.totalDonnes)}</p><ul>{d.engagements.donnes.map((x) => <li key={x.libelle} className="flex justify-between border-t border-slate-100 py-0.5"><span>{x.libelle}</span><span>{fmt(x.montant)}</span></li>)}</ul></div>
            <div><p className="font-semibold">Reçus · {fmt(d.engagements.totalRecus)}</p><ul>{d.engagements.recus.map((x) => <li key={x.libelle} className="flex justify-between border-t border-slate-100 py-0.5"><span>{x.libelle}</span><span>{fmt(x.montant)}</span></li>)}</ul></div>
          </div>
        )}
      </section>
    </div>
  );
}
