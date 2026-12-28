"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Paie = { id: string; periode: string; statut: string; payee: boolean; bulletins: number; totaux: { brut: number; netCalcule: number; patronales: number }; avertissement: string | null; faite: boolean; paiementFait: boolean };
type Donnees = { dotations: { total: number; detail: { code: string; label: string; dotation: number; compte: string }[]; anomalies: string[]; faite: boolean; immobilisations: number }; paie: Paie[]; stocks: { initial: Record<string, number>; faite: boolean }; devises: { liste: { devise: string; lignes: number }[]; faite: boolean } };

export default function OngletModules({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [datePaie, setDatePaie] = useState(new Date().toISOString().slice(0, 10));
  const [tresoPaie, setTresoPaie] = useState("521100");
  const [stockFinal, setStockFinal] = useState<{ compte: string; montant: number }[]>([{ compte: "311000", montant: 0 }]);
  const [cours, setCours] = useState<Record<string, number>>({});
  const [hono, setHono] = useState({ du: `${exercice}-01-01`, au: `${exercice}-12-31` });

  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/modules?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const generer = async (corps: object, ok: (r: Record<string, unknown>) => string) => {
    const r = await appelApi("/api/compta/modules", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (r) { signaler({ ok: true, texte: ok(r) }); void charger(); surChangement(); }
  };

  if (!d) return <LoadingState />;
  const carte = "rounded border border-slate-200 p-3 space-y-2";
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Les écritures produites ici partent en brouillon dans le journal : revoyez-les dans l&apos;onglet Écritures avant de les valider. Chacune n&apos;est générée qu&apos;une fois.</p>

      <div className={carte}>
        <h3 className="font-semibold text-sm">Immobilisations — dotations {exercice}</h3>
        <p className="text-sm">{d.dotations.immobilisations} immobilisation(s) au registre · dotation de l&apos;exercice : <strong>{fmt(d.dotations.total) || 0}</strong></p>
        {d.dotations.detail.length > 0 && <ul className="text-xs list-disc pl-5">{d.dotations.detail.map((x) => <li key={x.code}>{x.code} {x.label} — {fmt(x.dotation)} au {x.compte}</li>)}</ul>}
        {d.dotations.anomalies.length > 0 && <ul className="text-xs text-amber-700 list-disc pl-5">{d.dotations.anomalies.map((a) => <li key={a}>{a}</li>)}</ul>}
        {d.dotations.faite ? <p className="text-xs text-emerald-700">Dotations déjà générées.</p> : d.dotations.total > 0 && <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => generer({ action: "dotations", exercice }, () => "Écriture de dotations créée en brouillon.")}>Générer l&apos;écriture de dotations</button>}
        <p className="text-xs text-slate-500">Le registre se tient dans Immobilisations ; le compte d&apos;amortissement est déduit de la catégorie.</p>
      </div>

      <div className={carte}>
        <h3 className="font-semibold text-sm">Paie <a href={`/payroll/comptabilite?clientId=${clientId}`} className="ml-2 text-xs font-normal text-primary underline">liaison détaillée : organismes, règlements par salarié, avances, reversements, concordance →</a></h3>
        <div className="flex gap-2 items-end text-sm">
          <label>Date de l&apos;écriture<br /><input type="date" className={champ} value={datePaie} onChange={(e) => setDatePaie(e.target.value)} /></label>
          <label>Paiement par<br /><select className={champ} value={tresoPaie} onChange={(e) => setTresoPaie(e.target.value)}><option value="521100">Banque</option><option value="571100">Caisse</option></select></label>
        </div>
        {!d.paie.length ? <p className="text-sm text-slate-500">Aucune période de paie validée pour ce dossier.</p> : (
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th>Période</th><th>Bulletins</th><th className="text-right">Brut</th><th className="text-right">Net</th><th className="text-right">Patronal</th><th>Salaires</th><th>Paiement</th></tr></thead>
            <tbody>
              {d.paie.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 align-top">
                  <td>{p.periode}{p.avertissement && <div className="text-amber-700">{p.avertissement}</div>}</td><td>{p.bulletins}</td><td className="text-right">{fmt(p.totaux.brut)}</td><td className="text-right">{fmt(p.totaux.netCalcule)}</td><td className="text-right">{fmt(p.totaux.patronales)}</td>
                  <td>{p.faite ? "générée" : <button className="underline text-emerald-700" onClick={() => generer({ action: "paie", periodId: p.id, date: datePaie }, () => `Écriture de salaires ${p.periode} créée en brouillon.`)}>Générer</button>}</td>
                  <td>{p.paiementFait ? "générée" : <button className="underline text-emerald-700" onClick={() => generer({ action: "paiementPaie", periodId: p.id, date: datePaie, compteTresorerie: tresoPaie }, () => `Paiement des salaires ${p.periode} créé en brouillon.`)}>Générer</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className={carte}>
        <h3 className="font-semibold text-sm">Stocks — variation de clôture {exercice}</h3>
        <p className="text-xs text-slate-600">Stock initial au journal : {Object.keys(d.stocks.initial).length ? Object.entries(d.stocks.initial).map(([c, m]) => `${c} : ${fmt(m) || 0}`).join(" · ") : "aucun"}. Saisissez le stock final d&apos;inventaire par compte (31 marchandises, 32 matières, 36 produits finis…).</p>
        {stockFinal.map((s, i) => (
          <div key={i} className="flex gap-2 text-sm">
            <input className={`${champ} w-24`} value={s.compte} onChange={(e) => setStockFinal(stockFinal.map((x, k) => k === i ? { ...x, compte: e.target.value.replace(/\D/g, "") } : x))} />
            <input type="number" min={0} className={`${champ} w-36`} value={s.montant || ""} onChange={(e) => setStockFinal(stockFinal.map((x, k) => k === i ? { ...x, montant: Number(e.target.value) } : x))} />
          </div>
        ))}
        <div className="flex gap-2">
          <button className="text-xs underline" onClick={() => setStockFinal([...stockFinal, { compte: "", montant: 0 }])}>+ compte</button>
          {d.stocks.faite ? <span className="text-xs text-emerald-700">Variation déjà générée.</span> : <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => generer({ action: "stocks", exercice, final: Object.fromEntries(stockFinal.filter((s) => s.compte).map((s) => [s.compte, s.montant])) }, () => "Variation des stocks créée en brouillon.")}>Générer la variation des stocks</button>}
        </div>
      </div>

      {d.devises.liste.length > 0 && (
        <div className={carte}>
          <h3 className="font-semibold text-sm">Devises — écarts de conversion de clôture {exercice}</h3>
          <p className="text-xs text-slate-600">Créances et dettes en devises non soldées : saisissez le cours de clôture de chaque devise (en FCFA). Pertes latentes au 478, gains latents au 479 ; la provision pour perte de change et l&apos;annulation à l&apos;ouverture restent à passer par l&apos;expert.</p>
          <div className="flex flex-wrap gap-3 text-sm">{d.devises.liste.map((x) => <label key={x.devise}>{x.devise} ({x.lignes} ligne(s))<br /><input type="number" min={0} step="0.0001" className={`${champ} w-32`} value={cours[x.devise] || ""} onChange={(e) => setCours({ ...cours, [x.devise]: Number(e.target.value) })} /></label>)}</div>
          {d.devises.faite ? <p className="text-xs text-emerald-700">Écarts déjà générés.</p> : <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => generer({ action: "ecarts", exercice, cours: Object.fromEntries(Object.entries(cours).filter(([, v]) => v > 0)) }, (r) => `Écarts créés en brouillon : gains latents ${fmt(Number(r.gainsLatents)) || 0}, pertes latentes ${fmt(Number(r.pertesLatentes)) || 0}.`)}>Générer les écarts de conversion</button>}
        </div>
      )}

      <div className={carte}>
        <h3 className="font-semibold text-sm">Honoraires du cabinet</h3>
        <p className="text-xs text-slate-600">Si ce dossier est celui du cabinet lui-même : chaque facture d&apos;honoraires devient une écriture de vente (tiers client créé au besoin), et chaque paiement constaté un règlement.</p>
        <div className="flex gap-2 items-end text-sm">
          <label>Du<br /><input type="date" className={champ} value={hono.du} onChange={(e) => setHono({ ...hono, du: e.target.value })} /></label>
          <label>Au<br /><input type="date" className={champ} value={hono.au} onChange={(e) => setHono({ ...hono, au: e.target.value })} /></label>
          <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={async () => { if ((await confirmer("Comptabiliser les honoraires du cabinet dans CE dossier ?"))) void generer({ action: "honoraires", ...hono }, (r) => `${r.creees} écriture(s) créée(s) en brouillon pour ${r.factures} facture(s).${(r.erreurs as string[]).length ? " " + (r.erreurs as string[]).join(" ; ") : ""}`); }}>Comptabiliser</button>
        </div>
      </div>
    </div>
  );
}
