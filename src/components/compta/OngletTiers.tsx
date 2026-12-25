"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Balance = { aEchoir: number; j0_30: number; j31_60: number; j61_90: number; plus90: number; solde: number } | null;
type Tiers = { id: string; type: string; code: string; nom: string; compteCollectif: string; telephone: string | null; email: string | null; delaiPaiementJours: number; actif: boolean; nonResident?: boolean; balance: Balance };
type LigneReleve = { id: string; date: string; journal?: string; numero?: number; piece?: string; libelle: string; debit: number; credit: number; lettrage: string | null; solde: number; echeance: string | null };
const TYPES = [["CLIENT", "Client"], ["FOURNISSEUR", "Fournisseur"], ["SALARIE", "Salarié"], ["AUTRE", "Autre"]] as const;

export default function OngletTiers({ clientId, signaler, surChangement }: { clientId: string; signaler: (m: Message) => void; surChangement: () => void }) {
  const [tiers, setTiers] = useState<Tiers[]>([]);
  const [sansTiers, setSansTiers] = useState(0);
  const [filtre, setFiltre] = useState("CLIENT");
  const [nouveau, setNouveau] = useState({ type: "CLIENT", nom: "", telephone: "", email: "", delaiPaiementJours: 30 });
  const [releve, setReleve] = useState<{ tiers: Tiers; lignes: LigneReleve[] } | null>(null);

  const charger = useCallback(async () => {
    const d = await appelApi(`/api/compta/tiers?clientId=${clientId}`, signaler);
    if (d) { setTiers(d.tiers); setSansTiers(d.lignesSansTiers); }
  }, [clientId, signaler]);
  useEffect(() => { void charger(); }, [charger]);

  const creer = async () => {
    const d = await appelApi("/api/compta/tiers", signaler, { method: "POST", body: JSON.stringify({ clientId, ...nouveau, email: nouveau.email || undefined, telephone: nouveau.telephone || undefined }) });
    if (d) { signaler({ ok: true, texte: `Tiers ${d.tiers.code} créé (compte ${d.tiers.compteCollectif}).` }); setNouveau({ ...nouveau, nom: "", telephone: "", email: "" }); void charger(); surChangement(); }
  };
  const ouvrir = async (t: Tiers) => {
    const d = await appelApi(`/api/compta/tiers/${t.id}`, signaler);
    if (d) setReleve({ tiers: t, lignes: d.lignes });
  };
  const lettrerAuto = async (tiersId?: string) => {
    const d = await appelApi("/api/compta/lettrage", signaler, { method: "POST", body: JSON.stringify({ clientId, auto: true, tiersId }) });
    if (d) { signaler({ ok: true, texte: `${d.groupes} lettrage(s) automatique(s), ${d.lignes} lignes lettrées.` }); void charger(); if (releve) void ouvrir(releve.tiers); }
  };

  const liste = tiers.filter((t) => t.type === filtre);
  const tot = liste.reduce((s, t) => ({ solde: s.solde + (t.balance?.solde ?? 0), echu: s.echu + (t.balance ? t.balance.solde - t.balance.aEchoir : 0) }), { solde: 0, echu: 0 });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-end">
        {TYPES.map(([v, l]) => <button key={v} onClick={() => setFiltre(v)} className={`px-3 py-1.5 rounded text-sm ${filtre === v ? "bg-slate-800 text-white" : "border border-slate-300"}`}>{l}s ({tiers.filter((t) => t.type === v).length})</button>)}
        <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={() => lettrerAuto()}>Lettrage automatique de tous les tiers</button>
      </div>
      {sansTiers > 0 && <p className="text-sm text-amber-700">{sansTiers} ligne(s) validée(s) sur des comptes 40/41 sans tiers : elles n&apos;entrent pas dans les comptes individuels.</p>}

      <div className="rounded border border-slate-200 p-3 flex flex-wrap gap-2 items-end text-sm">
        <label>Type<br /><select className={champ} value={nouveau.type} onChange={(e) => setNouveau({ ...nouveau, type: e.target.value })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Nom<br /><input className={champ} value={nouveau.nom} onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })} /></label>
        <label>Téléphone<br /><input className={`${champ} w-32`} value={nouveau.telephone} onChange={(e) => setNouveau({ ...nouveau, telephone: e.target.value })} /></label>
        <label>E-mail<br /><input className={champ} value={nouveau.email} onChange={(e) => setNouveau({ ...nouveau, email: e.target.value })} /></label>
        <label>Délai (jours)<br /><input type="number" className={`${champ} w-20`} value={nouveau.delaiPaiementJours} onChange={(e) => setNouveau({ ...nouveau, delaiPaiementJours: Number(e.target.value) })} /></label>
        <button disabled={!nouveau.nom.trim()} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={creer}>Créer le tiers</button>
      </div>

      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500"><th>Code</th><th>Nom</th><th>Compte</th><th className="text-right">À échoir</th><th className="text-right">0–30 j</th><th className="text-right">31–60 j</th><th className="text-right">61–90 j</th><th className="text-right">+90 j</th><th className="text-right">Solde</th></tr></thead>
        <tbody>
          {liste.map((t) => (
            <tr key={t.id} className="border-t border-slate-100">
              <td>{t.code}</td><td><button className="underline" onClick={() => ouvrir(t)}>{t.nom}</button></td><td>{t.compteCollectif}{t.type === "FOURNISSEUR" && <label className="ml-2 text-[10px] text-slate-500" title="Fournisseur non résident : TVA autoliquidée sur ses prestations"><input type="checkbox" className="mr-0.5 align-middle" checked={!!t.nonResident} onChange={async (e) => { const r = await fetch(`/api/compta/tiers/${t.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nonResident: e.target.checked }) }); if (r.ok) void charger(); }} />non résident</label>}</td>
              <td className="text-right">{fmt(t.balance?.aEchoir ?? 0)}</td><td className="text-right">{fmt(t.balance?.j0_30 ?? 0)}</td><td className="text-right">{fmt(t.balance?.j31_60 ?? 0)}</td><td className="text-right">{fmt(t.balance?.j61_90 ?? 0)}</td><td className="text-right text-red-700">{fmt(t.balance?.plus90 ?? 0)}</td><td className="text-right font-medium">{fmt(t.balance?.solde ?? 0) || "0"}</td>
            </tr>
          ))}
          <tr className="font-semibold border-t-2 border-slate-300"><td colSpan={8}>Total ({fmt(tot.echu) || 0} échus)</td><td className="text-right">{fmt(tot.solde) || "0"}</td></tr>
        </tbody>
      </table>

      {releve && (
        <div className="rounded border border-slate-200 p-3 space-y-2">
          <div className="flex justify-between items-center"><h3 className="font-semibold text-sm">Relevé de compte — {releve.tiers.code} {releve.tiers.nom}</h3><button className="text-sm underline" onClick={() => lettrerAuto(releve.tiers.id)}>Lettrer automatiquement ce tiers</button></div>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th>Date</th><th>Pièce</th><th>Libellé</th><th>Échéance</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde</th><th>Lettrage</th></tr></thead>
            <tbody>
              {releve.lignes.map((l) => <tr key={l.id} className="border-t border-slate-100"><td>{l.date.slice(0, 10)}</td><td>{l.journal}{l.numero ?? ""} {l.piece}</td><td>{l.libelle}</td><td>{l.echeance?.slice(0, 10)}</td><td className="text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td><td className="text-right">{fmt(l.solde) || "0"}</td><td>{l.lettrage}</td></tr>)}
              {!releve.lignes.length && <tr><td colSpan={8} className="text-slate-500 py-2">Aucun mouvement.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
