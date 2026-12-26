"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Balance = { arrete: string; colonnes: string[]; lignes: { tiersId: string; nom: string; compte: string; tranches: number[]; avoirNonImpute: number; total: number }[]; totaux: number[]; total: number };
type Seuil = { seuilSignification: number; seuilInsignifiant: number; bases: { base: string; montant: number; bas: number; haut: number }[]; propose: number; insignifiant: number };

/** Seuil de signification de la révision et balance âgée des clients et des fournisseurs. */
export default function BalanceAgeeSeuil({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [type, setType] = useState<"CLIENT" | "FOURNISSEUR">("CLIENT");
  const [b, setB] = useState<Balance | null>(null);
  const [s, setS] = useState<Seuil | null>(null);
  const [saisie, setSaisie] = useState({ seuilSignification: 0, seuilInsignifiant: 0 });
  const chargerB = useCallback(async () => { const r = await appelApi(`/api/compta/balance-agee?clientId=${clientId}&exercice=${exercice}&type=${type}`, signaler); if (r) setB(r); }, [clientId, exercice, type, signaler]);
  const chargerS = useCallback(async () => { const r = await appelApi(`/api/compta/seuil?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) { setS(r); setSaisie({ seuilSignification: r.seuilSignification, seuilInsignifiant: r.seuilInsignifiant }); } }, [clientId, exercice, signaler]);
  useEffect(() => { void chargerB(); }, [chargerB]);
  useEffect(() => { void chargerS(); }, [chargerS]);

  return (
    <div className="space-y-4 text-sm">
      {s && (
        <section className="rounded border border-slate-200 p-3 space-y-2">
          <h3 className="font-semibold">Seuil de signification</h3>
          <p className="text-xs text-slate-600">Au-delà du seuil, une anomalie est significative ; en dessous du seuil des anomalies insignifiantes, elle passe en fin de liste. Les contrôles de révision ci-dessus sont classés selon ces seuils.</p>
          {s.bases.length > 0 && (
            <table className="text-xs"><thead><tr className="text-left text-slate-500"><th>Base</th><th className="text-right">Montant {exercice}</th><th className="text-right">Fourchette usuelle</th></tr></thead>
              <tbody>{s.bases.map((x) => <tr key={x.base} className="border-t border-slate-100"><td>{x.base}</td><td className="text-right">{fmt(x.montant)}</td><td className="text-right">{fmt(x.bas)} à {fmt(x.haut)}</td></tr>)}</tbody></table>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <label>Seuil de signification<br /><input type="number" min={0} className={`${champ} w-36`} value={saisie.seuilSignification || ""} onChange={(e) => setSaisie({ ...saisie, seuilSignification: Number(e.target.value) })} /></label>
            <label>Anomalies insignifiantes sous<br /><input type="number" min={0} className={`${champ} w-36`} value={saisie.seuilInsignifiant || ""} onChange={(e) => setSaisie({ ...saisie, seuilInsignifiant: Number(e.target.value) })} /></label>
            {s.propose > 0 && <button type="button" className="rounded border border-slate-300 px-2 py-1 text-xs" onClick={() => setSaisie({ seuilSignification: s.propose, seuilInsignifiant: s.insignifiant })}>Reprendre la proposition ({fmt(s.propose)} / {fmt(s.insignifiant)})</button>}
            <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={async () => { const r = await appelApi("/api/compta/seuil", signaler, { method: "PUT", body: JSON.stringify({ clientId, ...saisie }) }); if (r) { signaler({ ok: true, texte: "Seuils enregistrés : ils s'appliquent aux contrôles de révision." }); void chargerS(); } }}>Enregistrer</button>
          </div>
          <p className="text-[11px] text-slate-500">Proposition : la plus basse des bornes usuelles (0,5 % du chiffre d&apos;affaires, 5 % du résultat, 1 % du bilan) ; seuil des anomalies insignifiantes à 5 % du seuil. Le choix revient à l&apos;expert.</p>
        </section>
      )}

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Balance âgée {b ? `au ${b.arrete}` : ""}</h3>
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className={champ} aria-label="Type de tiers"><option value="CLIENT">Clients</option><option value="FOURNISSEUR">Fournisseurs</option></select>
        </div>
        {!b ? null : b.lignes.length === 0 ? <p className="text-xs text-slate-500">Aucun solde non lettré.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Tiers</th>{b.colonnes.map((c) => <th key={c} className="text-right">{c}</th>)}<th className="text-right">Total</th></tr></thead>
              <tbody>
                {b.lignes.map((l) => <tr key={l.tiersId} className="border-t border-slate-100"><td>{l.nom} <span className="text-slate-400">{l.compte}</span></td>{l.tranches.map((t, i) => <td key={i} className={`text-right ${i >= 3 && t ? "font-semibold text-red-700" : ""}`}>{fmt(t)}</td>)}<td className="text-right font-semibold">{fmt(l.total)}{l.avoirNonImpute ? <span className="block text-[10px] font-normal text-slate-500">dont {fmt(l.avoirNonImpute)} non imputé</span> : null}</td></tr>)}
                <tr className="border-t-2 border-slate-300 font-bold"><td>Total</td>{b.totaux.map((t, i) => <td key={i} className="text-right">{fmt(t)}</td>)}<td className="text-right">{fmt(b.total)}</td></tr>
              </tbody></table>
          </div>
        )}
        <p className="text-[11px] text-slate-500">Ancienneté calculée sur l&apos;échéance (à défaut, la date) des pièces non lettrées ; les règlements non lettrés sont imputés sur les pièces les plus anciennes. Pour les clients, la dépréciation par tranche et le transfert en douteux se passent dans « Immobilisations & provisions ».</p>
      </section>
    </div>
  );
}
