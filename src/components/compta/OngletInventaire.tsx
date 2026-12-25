"use client";

import { useCallback, useEffect, useState } from "react";
import { LIBELLES_INVENTAIRE, type TypeInventaire } from "@/lib/compta/inventaire";
import { appelApi, champ, fmt, type Message } from "./commun";

type Ecr = { id: string; date: string; libelle: string; statut: string; montant: number; journal: string; numero: number | null; extournee: { id: string; statut: string } | null };
const AIDE: Record<TypeInventaire, string> = {
  CCA: "Charge payée ou facturée cette année pour une période de l'année suivante (loyer d'avance, assurance).",
  PCA: "Produit facturé cette année pour une prestation de l'année suivante.",
  FNP: "Achat consommé cette année dont la facture n'est pas encore arrivée.",
  FAE: "Prestation réalisée cette année, pas encore facturée.",
  CAP: "Charge de personnel de l'année payée l'année suivante (congés payés, primes).",
};

export default function OngletInventaire({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [liste, setListe] = useState<Ecr[]>([]);
  const [f, setF] = useState({ type: "CCA" as TypeInventaire, compteGestion: "", montant: 0, libelle: "" });
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/inventaire?clientId=${clientId}&exercice=${exercice}`, signaler); if (d) setListe(d.ecritures); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: (d: Record<string, unknown>) => string) => {
    const d = await appelApi("/api/compta/inventaire", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, ...corps }) });
    if (d) { signaler({ ok: true, texte: ok(d) }); void charger(); surChangement(); }
  };
  return (
    <div className="space-y-4">
      <div className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold text-sm">Écriture d&apos;inventaire au {exercice} (fin d&apos;exercice)</h3>
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <label>Type<br /><select className={champ} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as TypeInventaire })}>{(Object.keys(LIBELLES_INVENTAIRE) as TypeInventaire[]).map((t) => <option key={t} value={t}>{LIBELLES_INVENTAIRE[t]}</option>)}</select></label>
          <label>Compte de {f.type === "PCA" || f.type === "FAE" ? "produit" : "charge"}<br /><input className={`${champ} w-28`} placeholder={f.type === "PCA" || f.type === "FAE" ? "706100" : f.type === "CAP" ? "661100" : "622000"} value={f.compteGestion} onChange={(e) => setF({ ...f, compteGestion: e.target.value.replace(/\D/g, "") })} /></label>
          <label>Montant HT<br /><input type="number" min={0} className={`${champ} w-32`} value={f.montant || ""} onChange={(e) => setF({ ...f, montant: Number(e.target.value) })} /></label>
          <label className="flex-1 min-w-48">Libellé<br /><input className={`${champ} w-full`} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
          <button disabled={!f.compteGestion || !f.montant || !f.libelle} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={() => poster({ action: "creer", ...f }, () => "Écriture d'inventaire créée en brouillon (à extourner à l'ouverture).")}>Créer</button>
        </div>
        <p className="text-xs text-slate-500">{AIDE[f.type]} Montant hors taxes : la TVA se constate avec la facture.</p>
      </div>

      <div className="rounded border border-slate-200 p-3 space-y-2">
        <div className="flex justify-between items-center"><h3 className="font-semibold text-sm">Écritures à extourner de l&apos;exercice {exercice}</h3>
          <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={() => poster({ action: "extourner" }, (d) => `${d.creees} extourne(s) créée(s) en brouillon au premier jour de l'exercice suivant${Number(d.nonValidees) ? ` ; ${d.nonValidees} écriture(s) d'inventaire encore en brouillon, non extournée(s)` : ""}.`)}>Extourner à l&apos;ouverture</button></div>
        <table className="w-full text-sm">
          <tbody>
            {liste.map((e) => <tr key={e.id} className="border-t border-slate-100"><td>{e.date.slice(0, 10)}</td><td>{e.journal}{e.numero ?? ""}</td><td>{e.libelle}</td><td className="text-right">{fmt(e.montant)}</td><td>{e.statut === "VALIDEE" ? "validée" : "brouillon"}</td><td>{e.extournee ? `extournée (${e.extournee.statut === "VALIDEE" ? "validée" : "brouillon"})` : "à extourner"}</td></tr>)}
            {!liste.length && <tr><td className="text-slate-500 py-2">Aucune écriture d&apos;inventaire sur l&apos;exercice.</td></tr>}
          </tbody>
        </table>
        <p className="text-xs text-slate-500">L&apos;extourne reprend aussi les écarts de conversion de clôture. Seules les écritures validées sont extournées, chacune une seule fois.</p>
      </div>
    </div>
  );
}
