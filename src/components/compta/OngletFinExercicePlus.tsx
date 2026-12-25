"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";

type Tft = { lignes: Record<string, number>; ordre: string[]; ecartOperationnel: number; controle: { tresorerieBilan: number; variation: number } };
type LP = { type: "REINTEGRATION" | "DEDUCTION"; libelle: string; compte?: string | null; montant: number; origine?: string };
type El = { ligneId: string; compte: string; libelle: string; montant: number; debut: string; fin: string; validee: boolean; part: number };
const TOTAUX = new Set(["ZA", "ZB", "ZC", "ZD", "ZE", "ZF", "ZG", "ZH"]);

/** États de fin d'exercice : tableau des flux de trésorerie, passage au résultat fiscal, charges et produits constatés d'avance. */
export default function OngletFinExercicePlus({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [tft, setTft] = useState<{ tft: Tft; tftN1: Tft | null; libelles: Record<string, string> } | null>(null);
  const [pf, setPf] = useState<{ lignes: LP[]; propositions: LP[]; totaux: { resultatComptable: number; reintegrations: number; deductions: number; resultatFiscal: number }; simulation: { isDu?: number } | null; avertissement: string | null; regime?: string | null } | null>(null);
  const [lignesPf, setLignesPf] = useState<LP[]>([]);
  const [co, setCo] = useState<{ cloture: string; elements: El[]; total: number; candidates: { id: string; date: string; compte: string; libelle: string; debit: number; credit: number }[]; ecriture: { statut: string } | null } | null>(null);
  const [q, setQ] = useState("");
  const [per, setPer] = useState<Record<string, { debut: string; fin: string }>>({});
  const charger = useCallback(async () => {
    const t = await fetch(`/api/compta/tft?clientId=${clientId}&exercice=${exercice}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    setTft(t);
    const p = await appelApi(`/api/compta/passage-fiscal?clientId=${clientId}&exercice=${exercice}`, signaler);
    if (p) { setPf(p); setLignesPf(p.lignes); }
  }, [clientId, exercice, signaler]);
  const chargerCo = useCallback(async () => { const c = await appelApi(`/api/compta/cut-off?clientId=${clientId}&exercice=${exercice}&q=${encodeURIComponent(q)}`, signaler); if (c) setCo(c); }, [clientId, exercice, q, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  useEffect(() => { const t = setTimeout(() => void chargerCo(), 300); return () => clearTimeout(t); }, [chargerCo]);
  const enregistrerPf = async (l: LP[]) => { const d = await appelApi("/api/compta/passage-fiscal", signaler, { method: "PUT", body: JSON.stringify({ clientId, exercice, lignes: l }) }); if (d) { signaler({ ok: true, texte: "Tableau de passage enregistré." }); void charger(); } };
  const posterCo = async (corps: object, ok: string) => { const d = await appelApi("/api/compta/cut-off", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (d) { signaler({ ok: true, texte: ok }); void chargerCo(); surChangement(); } };

  return (
    <div className="space-y-6 text-sm">
      <section>
        <div className="flex gap-3 items-center mb-1"><h3 className="font-semibold">Tableau des flux de trésorerie {exercice}</h3>{tft && <button className="text-xs underline" onClick={() => void exporterXlsx(`TFT ${exercice}.xlsx`, [{ nom: "TFT", lignes: [["Réf.", "Libellé", String(exercice), String(exercice - 1)], ...tft.tft.ordre.map((k) => [k, tft.libelles[k], tft.tft.lignes[k], tft.tftN1?.lignes[k] ?? null])] }, ...(pf ? [{ nom: "Passage fiscal", lignes: [["Type", "Libellé", "Compte", "Montant"], ["", "Résultat comptable", "", pf.totaux.resultatComptable], ...pf.lignes.map((x) => [x.type === "REINTEGRATION" ? "Réintégration" : "Déduction", x.libelle, x.compte ?? "", x.montant]), ["", "Résultat fiscal", "", pf.totaux.resultatFiscal]] }] : [])])}>Exporter en Excel</button>}</div>
        {!tft ? <p className="text-xs text-slate-500">Aucune écriture validée sur l&apos;exercice.</p> : <>
          <table className="w-full text-xs max-w-3xl"><thead><tr className="text-left text-slate-500"><th>Réf.</th><th>Libellé</th><th className="text-right">{exercice}</th><th className="text-right">{exercice - 1}</th></tr></thead>
            <tbody>{tft.tft.ordre.map((k) => <tr key={k} className={`border-t border-slate-100 ${TOTAUX.has(k) ? "font-semibold bg-slate-50" : ""}`}><td>{k}</td><td>{tft.libelles[k]}</td><td className="text-right">{fmt(tft.tft.lignes[k]) || "—"}</td><td className="text-right">{tft.tftN1 ? fmt(tft.tftN1.lignes[k]) || "—" : "—"}</td></tr>)}</tbody></table>
          <p className={`text-xs mt-1 ${tft.tft.ecartOperationnel ? "text-amber-700" : "text-emerald-700"}`}>Contrôle : trésorerie de fin (ZH) {fmt(tft.tft.controle.tresorerieBilan) || 0} = trésorerie du bilan. {tft.tft.ecartOperationnel ? `Écart de ${fmt(tft.tft.ecartOperationnel)} entre le flux opérationnel déduit de la trésorerie et son calcul par la CAFG et le BFR : vérifiez les comptes d'attente, les fournisseurs d'immobilisations et les opérations sans trésorerie.` : "Flux opérationnel concordant avec la CAFG et la variation du BFR."}</p>
        </>}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Passage du résultat comptable au résultat fiscal</h3>
        {pf && <>
          {pf.regime && <p className="text-xs text-amber-700">{pf.regime}</p>}
          <table className="w-full text-xs max-w-3xl"><tbody>
            <tr className="font-semibold"><td colSpan={3}>Résultat comptable</td><td className="text-right">{fmt(pf.totaux.resultatComptable) || 0}</td><td /></tr>
            {lignesPf.map((l, i) => <tr key={i} className="border-t border-slate-100"><td>{l.type === "REINTEGRATION" ? "+ Réintégration" : "− Déduction"}</td><td><input className={`${champ} w-72`} value={l.libelle} onChange={(e) => setLignesPf(lignesPf.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)))} /></td><td>{l.compte}</td><td className="text-right"><input type="number" min={0} className={`${champ} w-28 text-right`} value={l.montant} onChange={(e) => setLignesPf(lignesPf.map((x, j) => (j === i ? { ...x, montant: Number(e.target.value) } : x)))} /></td><td><button className="underline text-red-600" onClick={() => setLignesPf(lignesPf.filter((_, j) => j !== i))}>retirer</button></td></tr>)}
            <tr className="font-semibold border-t"><td colSpan={3}>Résultat fiscal (après enregistrement)</td><td className="text-right">{fmt(pf.totaux.resultatFiscal) || 0}</td><td /></tr>
          </tbody></table>
          <div className="flex gap-2 text-xs">
            <button className="underline" onClick={() => setLignesPf([...lignesPf, { type: "REINTEGRATION", libelle: "", montant: 0, origine: "SAISIE" }])}>+ réintégration</button>
            <button className="underline" onClick={() => setLignesPf([...lignesPf, { type: "DEDUCTION", libelle: "", montant: 0, origine: "SAISIE" }])}>+ déduction</button>
            <button className="px-3 py-1 rounded bg-slate-800 text-white" onClick={() => enregistrerPf(lignesPf.filter((l) => l.libelle.trim()))}>Enregistrer</button>
          </div>
          {pf.propositions.length > 0 && <div className="text-xs bg-amber-50 rounded p-2">Pistes repérées dans les comptes (à confirmer) : {pf.propositions.map((p) => <button key={p.libelle + p.compte} className="block underline text-left" onClick={() => setLignesPf([...lignesPf, p])}>+ {p.libelle} — compte {p.compte} : {fmt(p.montant)}</button>)}</div>}
          <p className="text-xs text-slate-600">{pf.simulation?.isDu !== undefined ? `Impôt simulé sur le résultat fiscal enregistré : ${fmt(pf.simulation.isDu) || 0} (minimum de perception compris le cas échéant).` : pf.avertissement}</p>
        </>}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Charges et produits constatés d&apos;avance</h3>
        <p className="text-xs text-slate-500">Cherchez une facture d&apos;assurance, de loyer ou d&apos;abonnement, indiquez la période qu&apos;elle couvre : la part qui concerne l&apos;exercice suivant est calculée au prorata des jours et passée en brouillon (476 ou 477), extournée à l&apos;ouverture.</p>
        <input className={`${champ} w-72`} placeholder="Rechercher un libellé (assurance, loyer…)" value={q} onChange={(e) => setQ(e.target.value)} />
        {co && co.candidates.length > 0 && <table className="w-full text-xs"><tbody>{co.candidates.map((c) => { const v = per[c.id] ?? { debut: "", fin: "" }; return <tr key={c.id} className="border-t border-slate-100"><td>{c.date.slice(0, 10)}</td><td>{c.compte}</td><td>{c.libelle}</td><td className="text-right">{fmt(c.debit || c.credit)}</td><td><input type="date" className={champ} value={v.debut} onChange={(e) => setPer({ ...per, [c.id]: { ...v, debut: e.target.value } })} /> au <input type="date" className={champ} value={v.fin} onChange={(e) => setPer({ ...per, [c.id]: { ...v, fin: e.target.value } })} /></td><td><button disabled={!v.debut || !v.fin} className="underline disabled:opacity-40" onClick={() => posterCo({ action: "periode", ligneId: c.id, ...v }, "Période enregistrée.")}>enregistrer</button></td></tr>; })}</tbody></table>}
        {co && co.elements.length > 0 && <>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Compte</th><th>Libellé</th><th>Période</th><th className="text-right">Montant</th><th className="text-right">Part après clôture</th><th /></tr></thead>
            <tbody>{co.elements.map((e) => <tr key={e.ligneId} className="border-t border-slate-100"><td>{e.compte}</td><td>{e.libelle}{!e.validee && <span className="text-amber-700"> (brouillon, non retenu)</span>}</td><td>{e.debut.slice(0, 10)} → {e.fin.slice(0, 10)}</td><td className="text-right">{fmt(e.montant)}</td><td className="text-right">{fmt(e.part) || "—"}</td><td><button className="underline" onClick={() => posterCo({ action: "retirer", ligneId: e.ligneId }, "Période retirée.")}>retirer</button></td></tr>)}</tbody></table>
          {co.ecriture ? <p className="text-xs text-emerald-700">Écriture déjà passée ({co.ecriture.statut === "VALIDEE" ? "validée" : "brouillon"}).</p> : <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => posterCo({ action: "comptabiliser", exercice }, "Écriture des charges et produits constatés d'avance passée en brouillon.")}>Comptabiliser ({fmt(co.total) || 0})</button>}
        </>}
      </section>
    </div>
  );
}
