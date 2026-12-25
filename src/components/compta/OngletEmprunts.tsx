"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Ech = { numero: number; date: string; capitalDebut: number; interets: number; capital: number; assurance: number; total: number; capitalFin: number };
type E = { id: string; type: string; libelle: string; preteur: string | null; capital: number; tauxAnnuel: number; nombreEcheances: number; periodicite: number; montantEcheance: number; capitalRestant: number; echeancesPassees: number; echeancesGenerees: number; tableau: Ech[] };
const vide = { type: "EMPRUNT", libelle: "", preteur: "", capital: 0, tauxAnnuel: 9, nombreEcheances: 36, periodicite: 12, premiereEcheance: "", assurance: 0, compteTresorerie: "521100", dateOrigine: new Date().toISOString().slice(0, 10), categorie: "Matériel de transport", dureeAns: 5 };

export default function OngletEmprunts({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [liste, setListe] = useState<E[]>([]);
  const [f, setF] = useState(vide);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/emprunts?clientId=${clientId}`, signaler); if (d) setListe(d.emprunts); }, [clientId, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: (d: Record<string, unknown>) => string) => {
    const d = await appelApi("/api/compta/emprunts", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (d) { signaler({ ok: true, texte: ok(d) }); void charger(); surChangement(); }
    return !!d;
  };
  const creer = async () => {
    const { categorie, dureeAns, ...reste } = f;
    if (await poster({ action: "creer", ...reste, preteur: f.preteur || undefined, bien: f.type === "LOCATION_ACQUISITION" ? { categorie, dureeAns } : undefined }, () => f.type === "EMPRUNT" ? "Emprunt créé, écriture de déblocage en brouillon." : "Contrat créé : bien inscrit au registre et écriture d'entrée en brouillon.")) setF(vide);
  };
  return (
    <div className="space-y-4">
      <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
        <h3 className="font-semibold">Nouvel emprunt ou contrat de location-acquisition</h3>
        <div className="flex flex-wrap gap-2 items-end">
          <label>Nature<br /><select className={champ} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="EMPRUNT">Emprunt bancaire</option><option value="LOCATION_ACQUISITION">Location-acquisition (crédit-bail)</option></select></label>
          <label>Libellé<br /><input className={champ} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
          <label>{f.type === "EMPRUNT" ? "Banque" : "Bailleur"}<br /><input className={`${champ} w-32`} value={f.preteur} onChange={(e) => setF({ ...f, preteur: e.target.value })} /></label>
          <label>{f.type === "EMPRUNT" ? "Capital emprunté" : "Valeur du bien"}<br /><input type="number" min={0} className={`${champ} w-32`} value={f.capital || ""} onChange={(e) => setF({ ...f, capital: Number(e.target.value) })} /></label>
          <label>Taux annuel (%)<br /><input type="number" step="0.01" className={`${champ} w-20`} value={f.tauxAnnuel} onChange={(e) => setF({ ...f, tauxAnnuel: Number(e.target.value) })} /></label>
          <label>Échéances<br /><input type="number" min={1} className={`${champ} w-20`} value={f.nombreEcheances} onChange={(e) => setF({ ...f, nombreEcheances: Number(e.target.value) })} /></label>
          <label>Périodicité<br /><select className={champ} value={f.periodicite} onChange={(e) => setF({ ...f, periodicite: Number(e.target.value) })}><option value={12}>Mensuelle</option><option value={4}>Trimestrielle</option><option value={2}>Semestrielle</option><option value={1}>Annuelle</option></select></label>
          <label>Date d&apos;origine<br /><input type="date" className={champ} value={f.dateOrigine} onChange={(e) => setF({ ...f, dateOrigine: e.target.value })} /></label>
          <label>1re échéance<br /><input type="date" className={champ} value={f.premiereEcheance} onChange={(e) => setF({ ...f, premiereEcheance: e.target.value })} /></label>
          <label>Assurance / échéance<br /><input type="number" min={0} className={`${champ} w-24`} value={f.assurance || ""} onChange={(e) => setF({ ...f, assurance: Number(e.target.value) })} /></label>
          {f.type === "LOCATION_ACQUISITION" && <>
            <label>Catégorie du bien<br /><input className={`${champ} w-44`} value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })} /></label>
            <label>Durée d&apos;utilité (ans)<br /><input type="number" min={1} className={`${champ} w-16`} value={f.dureeAns} onChange={(e) => setF({ ...f, dureeAns: Number(e.target.value) })} /></label>
          </>}
          <button disabled={!f.libelle || !f.capital || !f.premiereEcheance} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={creer}>Créer</button>
        </div>
        <p className="text-xs text-slate-500">Location-acquisition : le bien est inscrit à l&apos;actif et amorti, la dette au passif ; chaque loyer se décompose en remboursement et intérêts (traitement du SYSCOHADA révisé).</p>
      </div>
      {liste.map((e) => (
        <div key={e.id} className="rounded border border-slate-200 p-3 text-sm space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div><strong>{e.libelle}</strong> {e.preteur && `— ${e.preteur}`} <span className="text-xs text-slate-500">({e.type === "EMPRUNT" ? "emprunt" : "location-acquisition"}, {e.tauxAnnuel} %, {e.nombreEcheances} échéances de {fmt(e.montantEcheance)})</span><div className="text-xs text-slate-600">Capital restant dû : {fmt(e.capitalRestant) || 0} · échéances passées : {e.echeancesPassees} · comptabilisées : {e.echeancesGenerees}</div></div>
            <div className="flex gap-2 text-xs items-start">
              {e.echeancesGenerees < e.echeancesPassees && <button className="px-2 py-1 rounded bg-emerald-600 text-white" onClick={() => poster({ action: "echeances", id: e.id }, (d) => `${d.creees} échéance(s) comptabilisée(s) en brouillon.`)}>Comptabiliser les échéances échues</button>}
              <button className="px-2 py-1 rounded border" onClick={() => poster({ action: "interetsCourus", id: e.id, exercice }, (d) => `Intérêts courus de ${fmt(Number(d.montant))} constatés en brouillon (extournés à l'ouverture).`)}>Intérêts courus {exercice}</button>
              <button className="underline" onClick={() => setOuvert(ouvert === e.id ? null : e.id)}>tableau</button>
            </div>
          </div>
          {ouvert === e.id && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>N°</th><th>Date</th><th className="text-right">Capital début</th><th className="text-right">Intérêts</th><th className="text-right">Capital</th><th className="text-right">Assurance</th><th className="text-right">Total</th><th className="text-right">Restant</th></tr></thead><tbody>{e.tableau.map((x) => <tr key={x.numero} className="border-t border-slate-100"><td>{x.numero}</td><td>{x.date.slice(0, 10)}</td><td className="text-right">{fmt(x.capitalDebut)}</td><td className="text-right">{fmt(x.interets)}</td><td className="text-right">{fmt(x.capital)}</td><td className="text-right">{fmt(x.assurance)}</td><td className="text-right">{fmt(x.total)}</td><td className="text-right">{fmt(x.capitalFin) || 0}</td></tr>)}</tbody></table>}
        </div>
      ))}
    </div>
  );
}
