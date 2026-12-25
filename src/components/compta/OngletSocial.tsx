"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

type Sub = { id: string; libelle: string; organisme: string | null; montant: number; dateOctroi: string; bien: string | null; repriseExercice: number; repriseComptabilisee: boolean };
type Archive = { id: string; exercice: number; empreinte: string; nombreEcritures: number; totalDebit: number; scelleePar: string | null; createdAt: string };
type Sal = { nom: string; salaireMensuel: number; anciennete: number; joursAcquis: number; joursPris: number };
const salVide: Sal = { nom: "", salaireMensuel: 0, anciennete: 0, joursAcquis: 0, joursPris: 0 };

export default function OngletSocial({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [subs, setSubs] = useState<Sub[]>([]);
  const [immos, setImmos] = useState<{ id: string; code: string; label: string }[]>([]);
  const [archives, setArchives] = useState<Archive[]>([]);
  const [s, setS] = useState({ libelle: "", organisme: "", montant: 0, dateOctroi: new Date().toISOString().slice(0, 10), fixedAssetId: "", compteContrepartie: "449100" });
  const [salaries, setSalaries] = useState<Sal[]>([{ ...salVide }]);
  const [tauxCharges, setTauxCharges] = useState(0);
  const [resultat, setResultat] = useState<{ type: string; total: number; detail: Record<string, unknown>[]; existante?: number; ajustement?: number } | null>(null);

  const charger = useCallback(async () => {
    const [a, b] = await Promise.all([appelApi(`/api/compta/subventions?clientId=${clientId}&exercice=${exercice}`, signaler), appelApi(`/api/compta/archives?clientId=${clientId}`, signaler)]);
    if (a) { setSubs(a.subventions); setImmos(a.immobilisations); }
    if (b) setArchives(b.archives);
  }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (url: string, corps: object) => { const d = await appelApi(url, signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (d) { void charger(); surChangement(); } return d; };

  const calculer = async (type: "CONGES" | "IFC", comptabiliser: boolean) => {
    const liste = salaries.filter((x) => x.nom.trim() && x.salaireMensuel > 0);
    if (!liste.length) { signaler({ ok: false, texte: "Renseignez au moins un salarié (nom et salaire)." }); return; }
    const d = await poster("/api/compta/provisions-sociales", { exercice, type, salaries: liste, tauxCharges, comptabiliser });
    if (d) { setResultat({ type, total: d.calcul.total, detail: d.calcul.detail, existante: d.provisionExistante, ajustement: d.ajustement }); if (comptabiliser) signaler({ ok: true, texte: "Écriture passée en brouillon dans le journal des opérations diverses." }); }
  };

  return (
    <div className="space-y-5 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Subventions d&apos;investissement</h3>
        <div className="flex flex-wrap gap-2 items-end">
          <label>Libellé<br /><input className={champ} value={s.libelle} onChange={(e) => setS({ ...s, libelle: e.target.value })} /></label>
          <label>Organisme<br /><input className={`${champ} w-36`} value={s.organisme} onChange={(e) => setS({ ...s, organisme: e.target.value })} /></label>
          <label>Montant<br /><input type="number" min={0} className={`${champ} w-32`} value={s.montant || ""} onChange={(e) => setS({ ...s, montant: Number(e.target.value) })} /></label>
          <label>Date d&apos;octroi<br /><input type="date" className={champ} value={s.dateOctroi} onChange={(e) => setS({ ...s, dateOctroi: e.target.value })} /></label>
          <label>Bien financé<br /><select className={`${champ} max-w-52`} value={s.fixedAssetId} onChange={(e) => setS({ ...s, fixedAssetId: e.target.value })}><option value="">— non rattachée —</option>{immos.map((i) => <option key={i.id} value={i.id}>{i.code} {i.label}</option>)}</select></label>
          <label>Contrepartie<br /><select className={champ} value={s.compteContrepartie} onChange={(e) => setS({ ...s, compteContrepartie: e.target.value })}><option value="449100">449100 État, subvention à recevoir</option><option value="521100">521100 Banque (déjà reçue)</option></select></label>
          <button disabled={!s.libelle || !s.montant} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={async () => { if (await poster("/api/compta/subventions", { action: "creer", ...s, organisme: s.organisme || undefined, fixedAssetId: s.fixedAssetId || undefined })) { signaler({ ok: true, texte: "Subvention enregistrée, écriture d'octroi en brouillon." }); setS({ ...s, libelle: "", organisme: "", montant: 0 }); } }}>Enregistrer</button>
        </div>
        {subs.length > 0 && <>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Subvention</th><th>Bien</th><th className="text-right">Montant</th><th className="text-right">Reprise {exercice}</th><th /></tr></thead>
            <tbody>{subs.map((x) => <tr key={x.id} className="border-t border-slate-100"><td>{x.libelle}{x.organisme && ` — ${x.organisme}`}</td><td>{x.bien ?? <span className="text-slate-400">non rattachée (reprise à saisir)</span>}</td><td className="text-right">{fmt(x.montant)}</td><td className="text-right">{fmt(x.repriseExercice)}</td><td>{x.repriseComptabilisee && <span className="text-emerald-700">passée</span>}</td></tr>)}</tbody></table>
          <button className="px-3 py-1.5 rounded border border-emerald-600 text-emerald-700" onClick={async () => { const d = await poster("/api/compta/subventions", { action: "reprises", exercice }); if (d) signaler({ ok: !(d.erreurs as string[]).length, texte: `${d.creees} reprise(s) passée(s) en brouillon (D 141 / C 799).${(d.erreurs as string[]).length ? " " + (d.erreurs as string[]).join(" ; ") : ""}` }); }}>Passer les reprises de {exercice}</button>
        </>}
        <p className="text-xs text-slate-500">La quote-part reprise suit la dotation aux amortissements du bien financé (dotation de l&apos;exercice ÷ base amortissable × subvention).</p>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Provisions sociales à la clôture {exercice}</h3>
        <table className="text-xs"><thead><tr className="text-left text-slate-500"><th>Salarié</th><th>Salaire mensuel</th><th>Ancienneté (ans)</th><th>Jours de congés acquis</th><th>Jours pris</th><th /></tr></thead>
          <tbody>{salaries.map((x, i) => {
            const maj = (v: Partial<Sal>) => setSalaries(salaries.map((y, j) => (j === i ? { ...y, ...v } : y)));
            return <tr key={i}><td><input className={champ} value={x.nom} onChange={(e) => maj({ nom: e.target.value })} /></td><td><input type="number" min={0} className={`${champ} w-28`} value={x.salaireMensuel || ""} onChange={(e) => maj({ salaireMensuel: Number(e.target.value) })} /></td><td><input type="number" min={0} className={`${champ} w-16`} value={x.anciennete || ""} onChange={(e) => maj({ anciennete: Number(e.target.value) })} /></td><td><input type="number" min={0} className={`${champ} w-16`} value={x.joursAcquis || ""} onChange={(e) => maj({ joursAcquis: Number(e.target.value) })} /></td><td><input type="number" min={0} className={`${champ} w-16`} value={x.joursPris || ""} onChange={(e) => maj({ joursPris: Number(e.target.value) })} /></td><td><button className="underline text-red-600" onClick={() => setSalaries(salaries.filter((_, j) => j !== i))}>retirer</button></td></tr>;
          })}</tbody></table>
        <div className="flex flex-wrap gap-2 items-end">
          <button className="underline" onClick={() => setSalaries([...salaries, { ...salVide }])}>+ salarié</button>
          <label>Charges sociales sur congés (%)<br /><input type="number" min={0} className={`${champ} w-20`} value={tauxCharges} onChange={(e) => setTauxCharges(Number(e.target.value))} /></label>
          <button className="px-3 py-1.5 rounded border" onClick={() => calculer("CONGES", false)}>Calculer les congés payés</button>
          <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => calculer("CONGES", true)}>Comptabiliser</button>
          <button className="px-3 py-1.5 rounded border" onClick={() => calculer("IFC", false)}>Calculer les indemnités de fin de carrière</button>
          <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => calculer("IFC", true)}>Ajuster la provision</button>
        </div>
        {resultat && <div className="text-xs bg-slate-50 p-2 rounded">
          <strong>{resultat.type === "CONGES" ? "Congés payés acquis non pris" : "Indemnités de fin de carrière"} : {fmt(resultat.total)}</strong>
          {resultat.type === "IFC" && <> · provision existante {fmt(resultat.existante ?? 0) || 0} · ajustement {fmt(resultat.ajustement ?? 0) || 0}</>}
          <ul>{resultat.detail.map((d, i) => <li key={i}>{String(d.nom)} : {resultat.type === "CONGES" ? `${d.jours} j → ${fmt(Number(d.total))}` : `${d.anciennete} an(s) → ${fmt(Number(d.indemnite))}`}</li>)}</ul>
        </div>}
        <p className="text-xs text-amber-700">Règles provisoires à faire valider par un praticien : salaire journalier = mensuel ÷ 26 ; barème par défaut des indemnités 25 % du salaire mensuel par année jusqu&apos;à 5 ans, 30 % de la 6e à la 10e, 40 % au-delà — vérifiez la convention collective applicable.</p>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Archivage scellé des écritures</h3>
        <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={async () => { const d = await poster("/api/compta/archives", { exercice }); if (d) signaler({ ok: true, texte: `Exercice ${exercice} scellé : ${d.archive.nombreEcritures} écritures validées, empreinte ${String(d.archive.empreinte).slice(0, 12)}…` }); }}>Sceller l&apos;exercice {exercice}</button>
        {archives.length > 0 && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Exercice</th><th>Scellé le</th><th>Écritures</th><th className="text-right">Total débit</th><th>Empreinte SHA-256</th><th /></tr></thead>
          <tbody>{archives.map((a) => <tr key={a.id} className="border-t border-slate-100"><td>{a.exercice}</td><td>{new Date(a.createdAt).toLocaleString("fr-FR")}{a.scelleePar && ` par ${a.scelleePar}`}</td><td>{a.nombreEcritures}</td><td className="text-right">{fmt(a.totalDebit)}</td><td className="font-mono">{a.empreinte.slice(0, 16)}…</td><td><button className="underline" onClick={async () => { const d = await appelApi(`/api/compta/archives?clientId=${clientId}&verifier=${a.id}`, signaler); if (d) signaler({ ok: d.conforme, texte: d.conforme ? "Archive intacte : les écritures validées n'ont pas changé depuis le scellement." : `Écart détecté : ${d.recalcul.nombreEcritures} écritures aujourd'hui contre ${a.nombreEcritures} au scellement (ou contenu différent).` }); }}>vérifier</button></td></tr>)}</tbody></table>}
        <p className="text-xs text-slate-500">L&apos;empreinte porte sur toutes les écritures validées de l&apos;exercice (journal, numéro, date, pièce, libellé, lignes). Toute modification ultérieure est détectée au recalcul.</p>
      </section>
    </div>
  );
}
