"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LIBELLE_ENGAGEMENT, LIBELLE_NATURE } from "@/lib/compta/cloture-avancee";
import { LoadingState } from "@/components/ui/LoadingState";

type Provision = { id: string; libelle: string; nature: string; typeCharge: string; compte: string; justification: string | null; dateOrigine: string; statut: string; comptabilise: number; estimationExercice: number | null; ajustement: number | null; ajustementPasse: boolean };
type Engagement = { id: string; sens: string; nature: string; beneficiaire: string; montant: number; dateDebut: string; echeance: string | null; description: string | null; actif: boolean };
type Echeance = { moisApresCloture: number; jour: number; fraction: number };
type Impot = { impotDu: number; acomptes: number; solde: number; aPayer: number; credit: number; echeancier: { rang: number; date: string; montant: number }[]; minimumApplique: boolean; resultatFiscal: number; avertissement: string | null; impotExercicePrecedent: number; echeances: Echeance[]; echeancesParDefaut: boolean };
type Donnees = { exercice: number; provisions: Provision[]; engagements: Engagement[]; impot: Impot };

const aujourdhui = () => new Date().toISOString().slice(0, 10);

/** Provisions pour risques et charges, engagements hors bilan et situation de l'impôt sur les bénéfices. */
export default function OngletRisques({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [p, setP] = useState({ libelle: "", nature: "LITIGE", typeCharge: "EXPLOITATION", justification: "", dateOrigine: aujourdhui() });
  const [e, setE] = useState({ sens: "DONNE", nature: "CAUTION", beneficiaire: "", montant: 0, dateDebut: aujourdhui(), echeance: "", description: "" });
  const [estim, setEstim] = useState<Record<string, number>>({});
  const [echeances, setEcheances] = useState<Echeance[]>([]);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/risques?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) { setD(r); setEcheances(r.impot.echeances); } }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok?: string) => { const r = await appelApi("/api/compta/risques", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (r) { if (ok) signaler({ ok: true, texte: ok }); void charger(); } return r; };

  if (!d) return <LoadingState />;
  const i = d.impot;
  return (
    <div className="space-y-5 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Impôt sur les bénéfices {d.exercice} : acomptes et solde</h3>
        {i.avertissement ? <p className="text-xs text-amber-800">{i.avertissement}</p> : (
          <div className="grid gap-3 sm:grid-cols-4">
            {[{ l: i.minimumApplique ? "Impôt dû (minimum forfaitaire)" : "Impôt dû", v: i.impotDu }, { l: "Acomptes versés (compte 441)", v: i.acomptes }, { l: i.credit ? "Crédit d'impôt" : "Solde à payer", v: i.credit || i.aPayer }, { l: "Résultat fiscal", v: i.resultatFiscal }].map((x) => (
              <div key={x.l} className="rounded bg-slate-50 p-2"><p className="text-[11px] text-slate-500">{x.l}</p><p className="font-bold tabular-nums">{fmt(x.v) || "0"}</p></div>
            ))}
          </div>
        )}
        <p className="text-xs text-slate-600">Impôt calculé sur le résultat comptable avant réintégrations ; le détail des réintégrations et déductions se fait dans « Flux, fiscal & cut-off ». L&apos;écriture d&apos;impôt se passe dans l&apos;onglet Clôture.</p>
        <div>
          <p className="text-xs font-semibold">Acomptes de l&apos;exercice suivant (base : impôt {d.exercice}) {i.echeancesParDefaut && <span className="font-normal text-amber-700">— échéancier type à confirmer pour votre pays</span>}</p>
          <table className="mt-1 text-xs"><thead><tr className="text-left text-slate-500"><th>Acompte</th><th>Mois après clôture</th><th>Jour</th><th>Fraction</th><th className="text-right">Date</th><th className="text-right">Montant</th></tr></thead>
            <tbody>{echeances.map((x, k) => (
              <tr key={k} className="border-t border-slate-100">
                <td>{k + 1}</td>
                <td><input type="number" min={0} max={24} className={`${champ} w-16`} value={x.moisApresCloture} onChange={(ev) => setEcheances(echeances.map((y, j) => (j === k ? { ...y, moisApresCloture: Number(ev.target.value) } : y)))} /></td>
                <td><input type="number" min={1} max={31} className={`${champ} w-14`} value={x.jour} onChange={(ev) => setEcheances(echeances.map((y, j) => (j === k ? { ...y, jour: Number(ev.target.value) } : y)))} /></td>
                <td><input type="number" min={0} max={1} step={0.0001} className={`${champ} w-20`} value={Math.round(x.fraction * 10000) / 10000} onChange={(ev) => setEcheances(echeances.map((y, j) => (j === k ? { ...y, fraction: Number(ev.target.value) } : y)))} /></td>
                <td className="text-right">{i.echeancier[k]?.date ?? ""}</td><td className="text-right">{fmt(i.echeancier[k]?.montant ?? 0)}</td>
              </tr>))}</tbody></table>
          <div className="mt-1 flex gap-2">
            <button type="button" className="rounded border border-slate-300 px-2 py-1 text-xs" onClick={() => setEcheances([...echeances, { moisApresCloture: 3, jour: 15, fraction: 1 / 3 }])} disabled={echeances.length >= 6}>Ajouter un acompte</button>
            <button type="button" className="rounded bg-slate-800 px-3 py-1 text-xs text-white" onClick={() => poster({ action: "echeances", echeances }, "Échéancier des acomptes enregistré pour ce dossier.")}>Enregistrer l&apos;échéancier</button>
          </div>
        </div>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Provisions pour risques et charges</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label>Libellé<br /><input className={`${champ} w-56`} value={p.libelle} onChange={(ev) => setP({ ...p, libelle: ev.target.value })} placeholder="Ex. : Litige prud'homal M. X" /></label>
          <label>Nature<br /><select className={champ} value={p.nature} onChange={(ev) => setP({ ...p, nature: ev.target.value })}>{Object.entries(LIBELLE_NATURE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Charge<br /><select className={champ} value={p.typeCharge} onChange={(ev) => setP({ ...p, typeCharge: ev.target.value })}><option value="EXPLOITATION">Exploitation (691/791)</option><option value="FINANCIERE">Financière (697/797)</option><option value="HAO">Hors activités ordinaires (851/861)</option></select></label>
          <label>Origine<br /><input type="date" className={champ} value={p.dateOrigine} onChange={(ev) => setP({ ...p, dateOrigine: ev.target.value })} /></label>
          <label className="min-w-[200px] flex-1">Justification<br /><input className={`${champ} w-full`} value={p.justification} onChange={(ev) => setP({ ...p, justification: ev.target.value })} placeholder="Assignation du …, avis de l'avocat…" /></label>
          <button type="button" disabled={p.libelle.trim().length < 2} className="rounded bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50" onClick={async () => { if (await poster({ action: "creerProvision", ...p, justification: p.justification || undefined }, "Provision inscrite au registre.")) setP({ ...p, libelle: "", justification: "" }); }}>Inscrire</button>
        </div>
        {d.provisions.length > 0 && (
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Provision</th><th>Compte</th><th className="text-right">Comptabilisé</th><th>Estimation à la clôture {d.exercice}</th><th className="text-right">Ajustement</th><th /></tr></thead>
            <tbody>{d.provisions.map((x) => (
              <tr key={x.id} className={`border-t border-slate-100 ${x.statut === "SOLDEE" ? "opacity-50" : ""}`}>
                <td><span className="font-semibold">{x.libelle}</span><br /><span className="text-slate-500">{LIBELLE_NATURE[x.nature as keyof typeof LIBELLE_NATURE] ?? x.nature}{x.justification ? ` — ${x.justification}` : ""}</span></td>
                <td className="font-mono">{x.compte}</td>
                <td className="text-right">{fmt(x.comptabilise) || "0"}</td>
                <td><div className="flex items-center gap-1"><input type="number" min={0} className={`${champ} w-28`} value={estim[x.id] ?? x.estimationExercice ?? ""} onChange={(ev) => setEstim({ ...estim, [x.id]: Number(ev.target.value) })} aria-label={`Estimation ${x.libelle}`} />{estim[x.id] !== undefined && <button type="button" className="rounded border border-slate-300 px-2 py-0.5" onClick={async () => { if (await poster({ action: "estimer", id: x.id, exercice, estimation: estim[x.id] })) { const n = { ...estim }; delete n[x.id]; setEstim(n); } }}>OK</button>}</div></td>
                <td className="text-right">{x.ajustement === null ? "" : x.ajustement > 0 ? `+${fmt(x.ajustement)} dotation` : x.ajustement < 0 ? `${fmt(-x.ajustement)} reprise` : "aucun"}</td>
                <td className="whitespace-nowrap">
                  {x.ajustementPasse ? <span className="text-emerald-700">passé</span> : x.ajustement ? <button type="button" className="rounded border border-emerald-600 px-2 py-0.5 text-emerald-700" onClick={async () => { if (await poster({ action: "comptabiliser", id: x.id, exercice }, "Écriture d'ajustement passée en brouillon (journal OD).")) surChangement(); }}>Comptabiliser</button> : null}
                  {x.statut !== "SOLDEE" && !x.comptabilise && x.estimationExercice === 0 && <button type="button" className="ml-1 rounded border border-slate-300 px-2 py-0.5" onClick={() => poster({ action: "solder", id: x.id }, "Provision soldée.")}>Solder</button>}
                </td>
              </tr>))}</tbody></table>
        )}
        <p className="text-xs text-slate-500">Le montant comptabilisé est relu dans le journal (brouillons compris) : rien n&apos;est jamais passé deux fois. Les comptes proposés (191 litiges, 192 garanties…) restent modifiables dans le plan du dossier.</p>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Engagements hors bilan</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label>Sens<br /><select className={champ} value={e.sens} onChange={(ev) => setE({ ...e, sens: ev.target.value })}><option value="DONNE">Donné</option><option value="RECU">Reçu</option></select></label>
          <label>Nature<br /><select className={champ} value={e.nature} onChange={(ev) => setE({ ...e, nature: ev.target.value })}>{Object.entries(LIBELLE_ENGAGEMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Bénéficiaire ou donneur<br /><input className={`${champ} w-48`} value={e.beneficiaire} onChange={(ev) => setE({ ...e, beneficiaire: ev.target.value })} /></label>
          <label>Montant<br /><input type="number" min={0} className={`${champ} w-32`} value={e.montant || ""} onChange={(ev) => setE({ ...e, montant: Number(ev.target.value) })} /></label>
          <label>Début<br /><input type="date" className={champ} value={e.dateDebut} onChange={(ev) => setE({ ...e, dateDebut: ev.target.value })} /></label>
          <label>Échéance<br /><input type="date" className={champ} value={e.echeance} onChange={(ev) => setE({ ...e, echeance: ev.target.value })} /></label>
          <button type="button" disabled={e.beneficiaire.trim().length < 2 || e.montant <= 0} className="rounded bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50" onClick={async () => { if (await poster({ action: "creerEngagement", ...e, echeance: e.echeance || undefined, description: e.description || undefined }, "Engagement inscrit au registre.")) setE({ ...e, beneficiaire: "", montant: 0, echeance: "" }); }}>Inscrire</button>
        </div>
        {d.engagements.length > 0 && (
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Sens</th><th>Nature</th><th>Bénéficiaire</th><th className="text-right">Montant</th><th>Échéance</th><th /></tr></thead>
            <tbody>{d.engagements.map((x) => (
              <tr key={x.id} className={`border-t border-slate-100 ${x.actif ? "" : "opacity-50"}`}><td>{x.sens === "DONNE" ? "Donné" : "Reçu"}</td><td>{LIBELLE_ENGAGEMENT[x.nature as keyof typeof LIBELLE_ENGAGEMENT] ?? x.nature}</td><td>{x.beneficiaire}</td><td className="text-right">{fmt(x.montant)}</td><td>{x.echeance ? x.echeance.slice(0, 10) : "—"}</td>
                <td><button type="button" className="rounded border border-slate-300 px-2 py-0.5" onClick={() => poster({ action: "basculerEngagement", id: x.id, actif: !x.actif })}>{x.actif ? "Clore" : "Rouvrir"}</button></td></tr>))}</tbody></table>
        )}
        <p className="text-xs text-slate-500">Les hypothèques, nantissements et gages donnés alimentent la note 1 (dettes garanties par des sûretés réelles) ; l&apos;ensemble figure dans la synthèse de l&apos;annexe.</p>
      </section>
    </div>
  );
}
