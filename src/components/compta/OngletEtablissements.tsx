"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";

type Etab = { id: string; code: string; libelle: string; adresse: string | null; actif: boolean };
type Ligne = { id: string; libelle: string; produits: number; charges: number; hao: number; resultat: number; soldeLiaison: number; classes: { classe: string; debit: number; credit: number }[] };
type Donnees = { etablissements: Etab[]; synthese: { parEtablissement: Ligne[]; resultatTotal: number; liaison: { total: number; equilibre: boolean; detail: string } }; ecritures: number; nonRattachees: number };

/** Établissements du dossier : liste, résultat et balance par établissement, comptes de liaison, éditions filtrées. */
export default function OngletEtablissements({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement?: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [n, setN] = useState({ code: "", libelle: "", adresse: "" });
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/etablissements?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => { const r = await appelApi("/api/compta/etablissements", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (r) { signaler({ ok: true, texte: ok }); void charger(); surChangement?.(); } return r; };
  if (!d) return <LoadingState />;
  const edition = (etat: string, etab: string) => `/comptabilite/journal/editions?clientId=${clientId}&exercice=${exercice}&etat=${etat}&etablissement=${etab}`;

  return (
    <div className="space-y-4 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Établissements du dossier</h3>
        <p className="text-xs text-slate-600">Agences, sites ou succursales d&apos;une même société. Une fois créés, chaque écriture peut être rattachée à un établissement depuis la saisie ; les écritures non rattachées restent au siège.</p>
        {d.etablissements.length > 0 && (
          <table className="text-xs"><thead><tr className="text-left text-slate-500"><th className="pr-3">Code</th><th className="pr-3">Libellé</th><th className="pr-3">Adresse</th><th>Actif</th></tr></thead>
            <tbody>{d.etablissements.map((e) => (
              <tr key={e.id} className="border-t border-slate-100"><td className="pr-3 font-medium">{e.code}</td><td className="pr-3">{e.libelle}</td><td className="pr-3">{e.adresse}</td>
                <td><input type="checkbox" checked={e.actif} onChange={(x) => poster({ action: "modifier", id: e.id, libelle: e.libelle, adresse: e.adresse ?? undefined, actif: x.target.checked }, x.target.checked ? "Établissement réactivé." : "Établissement désactivé : il n'est plus proposé à la saisie.")} /></td></tr>))}</tbody></table>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <label>Code<br /><input className={`${champ} w-24`} value={n.code} onChange={(e) => setN({ ...n, code: e.target.value.toUpperCase() })} placeholder="THIES" /></label>
          <label>Libellé<br /><input className={`${champ} w-56`} value={n.libelle} onChange={(e) => setN({ ...n, libelle: e.target.value })} placeholder="Agence de Thiès" /></label>
          <label>Adresse<br /><input className={`${champ} w-64`} value={n.adresse} onChange={(e) => setN({ ...n, adresse: e.target.value })} /></label>
          <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50" disabled={!n.code || n.libelle.length < 2} onClick={async () => { if (await poster({ action: "creer", code: n.code, libelle: n.libelle, adresse: n.adresse || undefined }, "Établissement créé.")) setN({ code: "", libelle: "", adresse: "" }); }}>Ajouter</button>
        </div>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Résultat par établissement — {exercice}</h3>
        <p className="text-xs text-slate-600">{d.ecritures} écritures validées de l&apos;exercice (hors à-nouveaux), dont {d.nonRattachees} non rattachées à un établissement.</p>
        <table className="w-full text-xs">
          <thead><tr className="text-left text-slate-500"><th>Établissement</th><th className="text-right">Produits</th><th className="text-right">Charges</th><th className="text-right">HAO</th><th className="text-right">Résultat</th><th className="text-right">Comptes de liaison</th><th>Éditions</th></tr></thead>
          <tbody>
            {d.synthese.parEtablissement.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="py-1">{e.libelle}</td><td className="text-right">{fmt(e.produits)}</td><td className="text-right">{fmt(e.charges)}</td><td className="text-right">{fmt(e.hao)}</td>
                <td className={`text-right font-semibold ${e.resultat < 0 ? "text-red-700" : ""}`}>{fmt(e.resultat) || "0"}</td><td className="text-right">{fmt(e.soldeLiaison)}</td>
                <td className="space-x-2 whitespace-nowrap"><a className="underline text-emerald-700" href={edition("balance", e.id)}>balance</a><a className="underline text-emerald-700" href={edition("grand-livre", e.id)}>grand livre</a><a className="underline text-emerald-700" href={edition("journal", e.id)}>journaux</a></td>
              </tr>))}
            <tr className="border-t-2 border-slate-300 font-semibold"><td>Société</td><td colSpan={3} /><td className="text-right">{fmt(d.synthese.resultatTotal) || "0"}</td><td className="text-right">{fmt(d.synthese.liaison.total)}</td><td /></tr>
          </tbody>
        </table>
        <p className={`text-xs ${d.synthese.liaison.equilibre ? "text-emerald-700" : "text-red-700"}`}>{d.synthese.liaison.detail}</p>
        <p className="text-[11px] text-slate-500">Comptes de liaison suivis : 184 à 187 (SYSCOHADA), à confirmer selon le plan du dossier. Les états financiers et la liasse restent établis au niveau de la société.</p>
      </section>
    </div>
  );
}
