"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Rubrique = { code: string; libelle: string; sens: "RECETTE" | "DEPENSE"; exploitation: boolean; montant?: number };
type Etat = { lignes: Rubrique[]; recettes: number; depenses: number; recettesExploitation: number; depensesExploitation: number; nonClasse: number; tresorerieOuverture: number; tresorerieCloture: number; variationCreances: number; variationDettes: number; resultat: number };

export default function OngletSMT({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [d, setD] = useState<{ systeme: string; rubriques: Rubrique[]; etat: Etat; mouvements: { id: string; date: string; libelle: string; statut: string }[] } | null>(null);
  const [f, setF] = useState({ sens: "RECETTE" as "RECETTE" | "DEPENSE", rubrique: "VENTES_MARCH", moyen: "CAISSE", montant: 0, date: new Date().toISOString().slice(0, 10), libelle: "", piece: "" });
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/smt?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => { const r = await appelApi("/api/compta/smt", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (r) { signaler({ ok: true, texte: ok }); void charger(); surChangement(); } return !!r; };
  if (!d) return null;
  const rubriques = d.rubriques.filter((r) => r.sens === f.sens);
  const enregistrer = async (valider: boolean) => { const rub = d.rubriques.find((r) => r.code === f.rubrique); if (await poster({ action: "mouvement", ...f, libelle: f.libelle || rub?.libelle || "Mouvement", piece: f.piece || undefined, valider }, valider ? "Mouvement enregistré et validé." : "Mouvement enregistré en brouillon.")) setF({ ...f, montant: 0, libelle: "", piece: "" }); };
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-3 items-center rounded bg-slate-50 p-2">
        <span>Système comptable du dossier : <strong>{d.systeme === "SMT" ? "système minimal de trésorerie" : "système normal"}</strong></span>
        <button className="underline" onClick={() => poster({ action: "systeme", systeme: d.systeme === "SMT" ? "NORMAL" : "SMT" }, "Système comptable modifié.")}>passer au {d.systeme === "SMT" ? "système normal" : "système minimal de trésorerie"}</button>
        <span className="text-xs text-slate-500">Le SMT vise les très petites entités sous les seuils de chiffre d&apos;affaires fixés par l&apos;Acte uniforme : vérifiez l&apos;éligibilité du client.</span>
      </div>
      <div className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Nouvelle recette ou dépense</h3>
        <div className="flex flex-wrap gap-2 items-end">
          <label>Nature<br /><select className={champ} value={f.sens} onChange={(e) => { const sens = e.target.value as "RECETTE" | "DEPENSE"; setF({ ...f, sens, rubrique: d.rubriques.find((r) => r.sens === sens)!.code }); }}><option value="RECETTE">Recette</option><option value="DEPENSE">Dépense</option></select></label>
          <label>Rubrique<br /><select className={champ} value={f.rubrique} onChange={(e) => setF({ ...f, rubrique: e.target.value })}>{rubriques.map((r) => <option key={r.code} value={r.code}>{r.libelle}</option>)}</select></label>
          <label>Payé par<br /><select className={champ} value={f.moyen} onChange={(e) => setF({ ...f, moyen: e.target.value })}><option value="CAISSE">Caisse</option><option value="BANQUE">Banque</option><option value="MOBILE">Mobile money</option></select></label>
          <label>Montant<br /><input type="number" min={0} className={`${champ} w-32`} value={f.montant || ""} onChange={(e) => setF({ ...f, montant: Number(e.target.value) })} /></label>
          <label>Date<br /><input type="date" className={champ} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label>Libellé<br /><input className={champ} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
          <label>Pièce<br /><input className={`${champ} w-24`} value={f.piece} onChange={(e) => setF({ ...f, piece: e.target.value })} /></label>
          <button disabled={!f.montant} className="px-3 py-1.5 rounded border disabled:opacity-50" onClick={() => enregistrer(false)}>Brouillon</button>
          <button disabled={!f.montant} className="px-3 py-1.5 rounded bg-emerald-600 text-white disabled:opacity-50" onClick={() => enregistrer(true)}>Enregistrer et valider</button>
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {(["RECETTE", "DEPENSE"] as const).map((sens) => (
          <div key={sens}><h3 className="font-semibold mb-1">{sens === "RECETTE" ? "Recettes" : "Dépenses"} {exercice}</h3>
            <table className="w-full text-xs"><tbody>{d.etat.lignes.filter((r) => r.sens === sens).map((r) => <tr key={r.code} className="border-t border-slate-100"><td>{r.libelle}{!r.exploitation && <span className="text-slate-400"> (hors exploitation)</span>}</td><td className="text-right">{fmt(r.montant ?? 0) || "—"}</td></tr>)}
              <tr className="border-t font-semibold"><td>Total</td><td className="text-right">{fmt(sens === "RECETTE" ? d.etat.recettes : d.etat.depenses) || 0}</td></tr></tbody></table>
          </div>
        ))}
      </div>
      <div className="rounded bg-emerald-50 p-3 text-xs space-y-1">
        <div>Trésorerie à l&apos;ouverture : <strong>{fmt(d.etat.tresorerieOuverture) || 0}</strong> · à la clôture : <strong>{fmt(d.etat.tresorerieCloture) || 0}</strong></div>
        <div>Recettes d&apos;exploitation {fmt(d.etat.recettesExploitation) || 0} − dépenses d&apos;exploitation {fmt(d.etat.depensesExploitation) || 0} + variation des créances {fmt(d.etat.variationCreances) || 0} − variation des dettes {fmt(d.etat.variationDettes) || 0} = <strong>résultat {fmt(d.etat.resultat) || 0}</strong></div>
        {d.etat.nonClasse !== 0 && <div className="text-amber-700">{fmt(d.etat.nonClasse)} de mouvements de trésorerie sans rubrique reconnue : vérifiez les comptes utilisés.</div>}
        <div className="text-slate-500">Créances et dettes de fin d&apos;exercice : saisissez-les comme factures de vente ou d&apos;achat non réglées (saisie guidée) pour qu&apos;elles entrent dans le résultat. Présentation provisoire, à faire valider par un praticien.</div>
      </div>
      {d.mouvements.length > 0 && <div><h3 className="font-semibold mb-1">Derniers mouvements saisis ici</h3><ul className="text-xs space-y-0.5">{d.mouvements.map((m) => <li key={m.id}>{m.date.slice(0, 10)} — {m.libelle} <span className={m.statut === "VALIDEE" ? "text-emerald-700" : "text-amber-700"}>({m.statut === "VALIDEE" ? "validé" : "brouillon"})</span></li>)}</ul></div>}
    </div>
  );
}
