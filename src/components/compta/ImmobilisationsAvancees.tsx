"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Immo = { id: string; code: string; label: string; compte: string; value: number; usefulLifeYears: number | null; parentId: string | null; vnc: number; depreciation: number; reevaluations: { date: string; ecart: number }[]; composants: number };
type Rap = { racine: string; brutRegistre: number; brutCompta: number; ecartBrut: number; amortRegistre: number; amortCompta: number; ecartAmort: number };
type Composant = { libelle: string; valeur: number; dureeAnnees: number };

/** Composants, réévaluation, test de dépréciation et rapprochement du registre avec la comptabilité. */
export default function ImmobilisationsAvancees({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [d, setD] = useState<{ immobilisations: Immo[]; rapprochement: Rap[] } | null>(null);
  const [choix, setChoix] = useState("");
  const [mode, setMode] = useState<"" | "composants" | "reevaluer" | "deprecier">("");
  const [comp, setComp] = useState<Composant[]>([{ libelle: "", valeur: 0, dureeAnnees: 10 }]);
  const [reev, setReev] = useState({ date: `${exercice}-12-31`, valeurActuelle: 0, dureeResiduelle: 10 });
  const [valeurTest, setValeurTest] = useState(0);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/immobilisations-avancees?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => { const r = await appelApi("/api/compta/immobilisations-avancees", signaler, { method: "POST", body: JSON.stringify({ clientId, immoId: choix, ...corps }) }); if (r) { signaler({ ok: true, texte: ok }); setMode(""); void charger(); surChangement(); } };
  if (!d) return null;
  const immo = d.immobilisations.find((i) => i.id === choix);
  const ecarts = d.rapprochement.filter((x) => Math.abs(x.ecartBrut) >= 1 || Math.abs(x.ecartAmort) >= 1);

  return (
    <div className="space-y-4">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Rapprochement du registre avec la comptabilité {exercice}</h3>
        {d.rapprochement.length === 0 ? <p className="text-xs text-slate-500">Ni immobilisation au registre ni compte d&apos;immobilisation mouvementé.</p> : (
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Compte</th><th className="text-right">Brut registre</th><th className="text-right">Brut comptabilité</th><th className="text-right">Écart</th><th className="text-right">Amort. registre</th><th className="text-right">Amort. comptabilité</th><th className="text-right">Écart</th></tr></thead>
            <tbody>{d.rapprochement.map((x) => <tr key={x.racine} className="border-t border-slate-100"><td className="font-mono">{x.racine}</td><td className="text-right">{fmt(x.brutRegistre)}</td><td className="text-right">{fmt(x.brutCompta)}</td><td className={`text-right ${Math.abs(x.ecartBrut) >= 1 ? "font-bold text-red-700" : "text-emerald-700"}`}>{Math.abs(x.ecartBrut) >= 1 ? fmt(x.ecartBrut) : "✓"}</td><td className="text-right">{fmt(x.amortRegistre)}</td><td className="text-right">{fmt(x.amortCompta)}</td><td className={`text-right ${Math.abs(x.ecartAmort) >= 1 ? "font-bold text-red-700" : "text-emerald-700"}`}>{Math.abs(x.ecartAmort) >= 1 ? fmt(x.ecartAmort) : "✓"}</td></tr>)}</tbody></table>
        )}
        {ecarts.length > 0 && <p className="text-xs text-red-700">{ecarts.length} compte(s) en écart : fiche manquante au registre, dotations non passées ou écriture mal imputée.</p>}
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Composants, réévaluation et dépréciation</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label>Immobilisation<br /><select className={`${champ} max-w-80`} value={choix} onChange={(e) => { setChoix(e.target.value); setMode(""); }}><option value="">— Choisir —</option>{d.immobilisations.filter((i) => !i.parentId).map((i) => <option key={i.id} value={i.id}>{i.code} {i.label} · VNC {fmt(i.vnc)}</option>)}</select></label>
          {immo && <>
            <button type="button" className={`rounded border px-2 py-1 text-xs ${mode === "composants" ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300"}`} onClick={() => setMode("composants")}>Décomposer</button>
            <button type="button" className={`rounded border px-2 py-1 text-xs ${mode === "reevaluer" ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300"}`} onClick={() => { setMode("reevaluer"); setReev({ ...reev, valeurActuelle: Math.round(immo.vnc) }); }}>Réévaluer</button>
            <button type="button" className={`rounded border px-2 py-1 text-xs ${mode === "deprecier" ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300"}`} onClick={() => { setMode("deprecier"); setValeurTest(Math.round(immo.vnc - immo.depreciation)); }}>Test de dépréciation</button>
          </>}
        </div>
        {immo && (immo.composants > 0 || immo.reevaluations.length > 0 || immo.depreciation > 0) && <p className="text-xs text-slate-600">{immo.composants ? `${immo.composants} composant(s) ou écart(s) de réévaluation suivis à part. ` : ""}{immo.depreciation ? `Dépréciation comptabilisée : ${fmt(immo.depreciation)}.` : ""}</p>}

        {immo && mode === "composants" && (
          <div className="space-y-2 rounded bg-slate-50 p-2 text-xs">
            <p>Chaque composant (toiture, moteur, agencements…) est amorti sur sa propre durée ; le reste de la valeur ({fmt(immo.value - comp.reduce((s, c) => s + c.valeur, 0))}) devient la structure. À faire avant la première dotation.</p>
            {comp.map((c, k) => (
              <div key={k} className="flex flex-wrap gap-2">
                <input className={`${champ} w-48`} placeholder="Composant" value={c.libelle} onChange={(e) => setComp(comp.map((x, j) => (j === k ? { ...x, libelle: e.target.value } : x)))} />
                <input type="number" min={0} className={`${champ} w-32`} placeholder="Valeur" value={c.valeur || ""} onChange={(e) => setComp(comp.map((x, j) => (j === k ? { ...x, valeur: Number(e.target.value) } : x)))} />
                <label className="flex items-center gap-1">Durée (ans)<input type="number" min={1} className={`${champ} w-16`} value={c.dureeAnnees} onChange={(e) => setComp(comp.map((x, j) => (j === k ? { ...x, dureeAnnees: Number(e.target.value) } : x)))} /></label>
              </div>
            ))}
            <div className="flex gap-2"><button type="button" className="rounded border border-slate-300 px-2 py-1" onClick={() => setComp([...comp, { libelle: "", valeur: 0, dureeAnnees: 10 }])}>Ajouter un composant</button>
              <button type="button" className="rounded bg-slate-800 px-3 py-1 text-white" onClick={() => poster({ action: "decomposer", composants: comp }, "Immobilisation décomposée : chaque composant a sa fiche et sa durée.")}>Décomposer</button></div>
          </div>
        )}
        {immo && mode === "reevaluer" && (
          <div className="flex flex-wrap items-end gap-2 rounded bg-slate-50 p-2 text-xs">
            <label>Date<br /><input type="date" className={champ} value={reev.date} onChange={(e) => setReev({ ...reev, date: e.target.value })} /></label>
            <label>Valeur actuelle (expertise)<br /><input type="number" min={0} className={`${champ} w-36`} value={reev.valeurActuelle || ""} onChange={(e) => setReev({ ...reev, valeurActuelle: Number(e.target.value) })} /></label>
            <label>Durée résiduelle (ans)<br /><input type="number" min={1} className={`${champ} w-20`} value={reev.dureeResiduelle} onChange={(e) => setReev({ ...reev, dureeResiduelle: Number(e.target.value) })} /></label>
            <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={() => poster({ action: "reevaluer", ...reev }, "Réévaluation passée en brouillon (écart en 106) ; l'écart est amorti sur la durée résiduelle.")}>Réévaluer</button>
            <p className="w-full text-slate-500">Écart = valeur actuelle − valeur nette comptable, porté en écart de réévaluation (106) ; il est suivi comme un composant amorti à partir de la date de réévaluation.</p>
          </div>
        )}
        {immo && mode === "deprecier" && (
          <div className="flex flex-wrap items-end gap-2 rounded bg-slate-50 p-2 text-xs">
            <p className="w-full">VNC au {exercice}-12-31 : <b>{fmt(immo.vnc)}</b> · dépréciation déjà comptabilisée : <b>{fmt(immo.depreciation) || "0"}</b></p>
            <label>Valeur actuelle (valeur d&apos;usage ou vénale)<br /><input type="number" min={0} className={`${champ} w-40`} value={valeurTest || ""} onChange={(e) => setValeurTest(Number(e.target.value))} /></label>
            <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={() => poster({ action: "deprecier", exercice, valeurActuelle: valeurTest }, "Dépréciation (ou reprise) passée en brouillon dans le journal OD.")}>Comptabiliser le test</button>
          </div>
        )}
      </section>
    </div>
  );
}
