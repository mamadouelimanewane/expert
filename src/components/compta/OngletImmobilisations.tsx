"use client";

import { useCallback, useEffect, useState } from "react";
import ImmobilisationsAvancees from "./ImmobilisationsAvancees";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";

type LigneImmo = { id: string; compte: string; libelle: string; debit: number; date: string };
type Immo = { id: string; code: string; label: string; category: string; value: number; vnc: number; status: string; usefulLifeYears: number | null; disposalDate: string | null };
type Tab = { compte: string; brutDebut: number; acquisitions: number; sorties: number; brutFin: number; amortDebut: number; dotations: number; reprises: number; amortFin: number };
type Creance = { tiersId: string; nom: string; montantTTC: number; jours: number };

export default function OngletImmobilisations({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [d, setD] = useState<{ aCreer: LigneImmo[]; immobilisations: Immo[]; tableau: Tab[]; creancesAgees: Creance[] } | null>(null);
  const [fiche, setFiche] = useState<{ ligneId: string; label: string; category: string; usefulLifeYears: number; depreciationMethod: string; serviceDate: string } | null>(null);
  const [cession, setCession] = useState<{ immoId: string; date: string; prix: number } | null>(null);
  const [tranches, setTranches] = useState([{ jours: 180, taux: 50 }, { jours: 365, taux: 100 }]);
  const [exclus, setExclus] = useState<string[]>([]);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/immobilisations?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: (r: Record<string, unknown>) => string) => {
    const r = await appelApi("/api/compta/immobilisations", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, ...corps }) });
    if (r) { signaler({ ok: true, texte: ok(r) }); setFiche(null); setCession(null); void charger(); surChangement(); }
  };
  if (!d) return <LoadingState />;
  const carte = "rounded border border-slate-200 p-3 space-y-2 text-sm";
  return (
    <div className="space-y-4">
      {d.aCreer.length > 0 && (
        <div className={carte}>
          <h3 className="font-semibold">Acquisitions du journal sans fiche d&apos;immobilisation ({d.aCreer.length})</h3>
          <table className="w-full text-xs"><tbody>{d.aCreer.slice(0, 50).map((l) => (
            <tr key={l.id} className="border-t border-slate-100"><td>{l.date.slice(0, 10)}</td><td>{l.compte}</td><td>{l.libelle}</td><td className="text-right">{fmt(l.debit)}</td>
              <td><button className="underline text-emerald-700" onClick={() => setFiche({ ligneId: l.id, label: l.libelle.slice(0, 120), category: /^245/.test(l.compte) ? "Matériel de transport" : /^244/.test(l.compte) ? "Matériel de bureau et informatique" : /^213/.test(l.compte) ? "Logiciel" : /^23/.test(l.compte) ? "Bâtiment et aménagements" : "Matériel et outillage", usefulLifeYears: 5, depreciationMethod: "LINEAIRE", serviceDate: l.date.slice(0, 10) })}>créer la fiche</button></td></tr>
          ))}</tbody></table>
          {fiche && (
            <div className="flex flex-wrap gap-2 items-end bg-slate-50 p-2 rounded">
              <label>Désignation<br /><input className={`${champ} w-56`} value={fiche.label} onChange={(e) => setFiche({ ...fiche, label: e.target.value })} /></label>
              <label>Catégorie<br /><input className={`${champ} w-48`} value={fiche.category} onChange={(e) => setFiche({ ...fiche, category: e.target.value })} /></label>
              <label>Durée (ans)<br /><input type="number" min={1} className={`${champ} w-16`} value={fiche.usefulLifeYears} onChange={(e) => setFiche({ ...fiche, usefulLifeYears: Number(e.target.value) })} /></label>
              <label>Méthode<br /><select className={champ} value={fiche.depreciationMethod} onChange={(e) => setFiche({ ...fiche, depreciationMethod: e.target.value })}><option value="LINEAIRE">Linéaire</option><option value="DEGRESSIF">Dégressif</option><option value="NON_AMORTISSABLE">Non amortissable</option></select></label>
              <label>Mise en service<br /><input type="date" className={champ} value={fiche.serviceDate} onChange={(e) => setFiche({ ...fiche, serviceDate: e.target.value })} /></label>
              <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "creerFiche", ...fiche }, () => "Fiche d'immobilisation créée.")}>Créer</button>
            </div>
          )}
        </div>
      )}

      <div className={carte}>
        <h3 className="font-semibold">Registre ({d.immobilisations.length})</h3>
        <table className="w-full text-xs">
          <thead><tr className="text-left text-slate-500"><th>Code</th><th>Désignation</th><th>Catégorie</th><th className="text-right">Valeur d&apos;origine</th><th className="text-right">VNC à la clôture</th><th /></tr></thead>
          <tbody>{d.immobilisations.map((i) => (
            <tr key={i.id} className={`border-t border-slate-100 ${i.status === "DISPOSED" ? "text-slate-400" : ""}`}><td>{i.code}</td><td>{i.label}</td><td>{i.category}</td><td className="text-right">{fmt(i.value)}</td><td className="text-right">{fmt(i.vnc) || 0}</td>
              <td>{i.status === "DISPOSED" ? `sortie le ${i.disposalDate?.slice(0, 10)}` : <button className="underline" onClick={() => setCession({ immoId: i.id, date: new Date().toISOString().slice(0, 10), prix: 0 })}>céder / mettre au rebut</button>}</td></tr>
          ))}</tbody>
        </table>
        {cession && (
          <div className="flex flex-wrap gap-2 items-end bg-slate-50 p-2 rounded">
            <label>Date de sortie<br /><input type="date" className={champ} value={cession.date} onChange={(e) => setCession({ ...cession, date: e.target.value })} /></label>
            <label>Prix de cession (0 = mise au rebut)<br /><input type="number" min={0} className={`${champ} w-36`} value={cession.prix || ""} onChange={(e) => setCession({ ...cession, prix: Number(e.target.value) })} /></label>
            <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "ceder", ...cession }, (r) => `Sortie passée en brouillon : VNC ${fmt(Number(r.vnc)) || 0}, ${Number(r.plusValue) >= 0 ? "plus" : "moins"}-value ${fmt(Math.abs(Number(r.plusValue))) || 0}.`)}>Passer l&apos;écriture de sortie</button>
          </div>
        )}
      </div>

      <div className={carte}>
        <h3 className="font-semibold">Tableau des immobilisations et des amortissements {exercice}</h3>
        <table className="w-full text-xs">
          <thead><tr className="text-left text-slate-500"><th>Compte</th><th className="text-right">Brut début</th><th className="text-right">Acquisitions</th><th className="text-right">Sorties</th><th className="text-right">Brut fin</th><th className="text-right">Amort. début</th><th className="text-right">Dotations</th><th className="text-right">Reprises</th><th className="text-right">Amort. fin</th><th className="text-right">Net</th></tr></thead>
          <tbody>{d.tableau.map((t) => <tr key={t.compte} className="border-t border-slate-100"><td>{t.compte}</td><td className="text-right">{fmt(t.brutDebut)}</td><td className="text-right">{fmt(t.acquisitions)}</td><td className="text-right">{fmt(t.sorties)}</td><td className="text-right">{fmt(t.brutFin)}</td><td className="text-right">{fmt(t.amortDebut)}</td><td className="text-right">{fmt(t.dotations)}</td><td className="text-right">{fmt(t.reprises)}</td><td className="text-right">{fmt(t.amortFin)}</td><td className="text-right">{fmt(t.brutFin - t.amortFin) || 0}</td></tr>)}</tbody>
        </table>
      </div>

      <div className={carte}>
        <h3 className="font-semibold">Créances clients douteuses</h3>
        {!d.creancesAgees.length ? <p className="text-xs text-slate-500">Aucune créance client non lettrée de plus de 90 jours (comptes de tiers individualisés).</p> : (
          <>
            <table className="w-full text-xs"><tbody>{d.creancesAgees.map((c) => <tr key={c.tiersId} className="border-t border-slate-100"><td><input type="checkbox" checked={!exclus.includes(c.tiersId)} onChange={(e) => setExclus(e.target.checked ? exclus.filter((x) => x !== c.tiersId) : [...exclus, c.tiersId])} /></td><td>{c.nom}</td><td className="text-right">{fmt(c.montantTTC)}</td><td>{c.jours} jours</td></tr>)}</tbody></table>
            <div className="flex flex-wrap gap-2 items-end">
              {tranches.map((t, i) => <label key={i}>Au-delà de<br /><input type="number" className={`${champ} w-16`} value={t.jours} onChange={(e) => setTranches(tranches.map((x, k) => k === i ? { ...x, jours: Number(e.target.value) } : x))} /> j : <input type="number" className={`${champ} w-16`} value={t.taux} onChange={(e) => setTranches(tranches.map((x, k) => k === i ? { ...x, taux: Number(e.target.value) } : x))} /> %</label>)}
              <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "depreciations", tranches, exclus }, (r) => `Dépréciation de ${fmt(Number(r.total))} passée en brouillon (reclassement en douteux et dotation), reprise à l'ouverture.`)}>Déprécier</button>
            </div>
            <p className="text-xs text-slate-500">Base hors taxes, taux par tranche d&apos;ancienneté : taux indicatifs à ajuster selon la situation de chaque débiteur (relances, procédure, garanties).</p>
          </>
        )}
      </div>
      <ImmobilisationsAvancees clientId={clientId} exercice={exercice} signaler={signaler} surChangement={surChangement} />
    </div>
  );
}
