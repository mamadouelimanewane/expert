"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, type Message } from "./commun";
import DroitsDossier from "./DroitsDossier";
import { LoadingState } from "@/components/ui/LoadingState";

type Params = { comptes: Record<string, string>; tauxTVA: number; seuils: { joursTiersAnciens: number; tvaMin: number; tvaMax: number }; planStrict: boolean; fiscalite: { prorata: number; regimeTVA: "DEBITS" | "ENCAISSEMENTS"; tauxRetenues: Record<string, number> } };
type Compte = { id: string; numero: string; intitule: string; actif: boolean };

export default function OngletParametres({ clientId, signaler, surChangement }: { clientId: string; signaler: (m: Message) => void; surChangement: () => void }) {
  const [p, setP] = useState<Params | null>(null);
  const [defauts, setDefauts] = useState<Record<string, string>>({});
  const [libelles, setLibelles] = useState<Record<string, string>>({});
  const [libRetenues, setLibRetenues] = useState<Record<string, string>>({});
  const [validation, setValidation] = useState<{ statut: string; note: string } | null>(null);
  const [plan, setPlan] = useState<Compte[]>([]);
  const [filtre, setFiltre] = useState("");
  const [nouveau, setNouveau] = useState({ numero: "", intitule: "" });

  const charger = useCallback(async () => {
    const [a, b] = await Promise.all([appelApi(`/api/compta/parametres?clientId=${clientId}`, signaler), appelApi(`/api/compta/plan?clientId=${clientId}`, signaler)]);
    if (a) { setP(a.parametres); setDefauts(a.defauts.comptes); setLibelles(a.libelles); setLibRetenues(a.libellesRetenues ?? {}); setValidation(a.validation); }
    if (b) setPlan(b.comptes);
  }, [clientId, signaler]);
  useEffect(() => { void charger(); }, [charger]);

  const enregistrer = async () => {
    if (!p) return;
    const d = await appelApi("/api/compta/parametres", signaler, { method: "PUT", body: JSON.stringify({ clientId, comptes: p.comptes, tauxTVA: p.tauxTVA, seuils: p.seuils, planStrict: p.planStrict, fiscalite: p.fiscalite }) });
    if (d) { signaler({ ok: true, texte: "Paramètres du dossier enregistrés." }); setP(d.parametres); surChangement(); }
  };
  const actionPlan = async (corps: object, ok: string) => {
    const d = await appelApi("/api/compta/plan", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (d) { signaler({ ok: true, texte: ok.replace("{n}", String(d.ajoutes ?? "")) }); void charger(); surChangement(); }
  };

  if (!p) return <LoadingState />;
  const liste = plan.filter((c) => !filtre || c.numero.startsWith(filtre) || c.intitule.toLowerCase().includes(filtre.toLowerCase()));
  return (
    <div className="space-y-4">
      {validation && <div className="rounded border border-amber-200 bg-amber-50 p-2 text-sm">{validation.note}</div>}

      <div className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold text-sm">Comptes par défaut du dossier</h3>
        <p className="text-xs text-slate-500">Utilisés par la saisie guidée, les pièces lues, la paie, les immobilisations, les honoraires et les écritures d&apos;inventaire.</p>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
          {Object.keys(defauts).map((k) => (
            <label key={k} className="flex items-center justify-between gap-2">
              <span className="text-xs">{libelles[k] ?? k}</span>
              <input className={`${champ} w-24 ${p.comptes[k] !== defauts[k] ? "border-emerald-500" : ""}`} value={p.comptes[k] ?? ""} onChange={(e) => setP({ ...p, comptes: { ...p.comptes, [k]: e.target.value.replace(/\D/g, "") } })} />
            </label>
          ))}
        </div>
      </div>

      <div className="rounded border border-slate-200 p-3 flex flex-wrap gap-4 items-end text-sm">
        <label>Taux normal de TVA (%)<br /><input type="number" step="0.01" className={`${champ} w-24`} value={p.tauxTVA} onChange={(e) => setP({ ...p, tauxTVA: Number(e.target.value) })} /></label>
        <label>Tiers « anciens » après (jours)<br /><input type="number" className={`${champ} w-24`} value={p.seuils.joursTiersAnciens} onChange={(e) => setP({ ...p, seuils: { ...p.seuils, joursTiersAnciens: Number(e.target.value) } })} /></label>
        <label>TVA / CA : alerte sous<br /><input type="number" step="0.05" className={`${champ} w-20`} value={p.seuils.tvaMin} onChange={(e) => setP({ ...p, seuils: { ...p.seuils, tvaMin: Number(e.target.value) } })} /> × taux</label>
        <label>et au-dessus de<br /><input type="number" step="0.05" className={`${champ} w-20`} value={p.seuils.tvaMax} onChange={(e) => setP({ ...p, seuils: { ...p.seuils, tvaMax: Number(e.target.value) } })} /> × taux</label>
        <label className="flex items-center gap-2 pb-1"><input type="checkbox" checked={p.planStrict} onChange={(e) => setP({ ...p, planStrict: e.target.checked })} />Plan strict (refuser les comptes absents du plan du dossier)</label>
        <label>Prorata de déduction (%)<br /><input type="number" min={0} max={100} className={`${champ} w-20`} value={p.fiscalite.prorata} onChange={(e) => setP({ ...p, fiscalite: { ...p.fiscalite, prorata: Number(e.target.value) } })} /></label>
        <label>Exigibilité de la TVA<br /><select className={champ} value={p.fiscalite.regimeTVA} onChange={(e) => setP({ ...p, fiscalite: { ...p.fiscalite, regimeTVA: e.target.value as "DEBITS" | "ENCAISSEMENTS" } })}><option value="DEBITS">Sur les factures (débits)</option><option value="ENCAISSEMENTS">Sur les encaissements (services)</option></select></label>
        {Object.entries(p.fiscalite.tauxRetenues).map(([k, v]) => <label key={k}>{libRetenues[k] ?? k} (%)<br /><input type="number" min={0} max={50} step="0.5" className={`${champ} w-20`} value={v} onChange={(e) => setP({ ...p, fiscalite: { ...p.fiscalite, tauxRetenues: { ...p.fiscalite.tauxRetenues, [k]: Number(e.target.value) } } })} /></label>)}
        <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={enregistrer}>Enregistrer les paramètres</button>
        <p className="w-full text-xs text-slate-500">Taux de retenue et règles de TVA provisoires : à confirmer pour chaque pays et chaque situation avant usage déclaratif.</p>
      </div>

      <div className="rounded border border-slate-200 p-3 space-y-2">
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <h3 className="font-semibold mr-2">Plan de comptes du dossier ({plan.length})</h3>
          <button className="px-3 py-1.5 rounded border border-slate-300" onClick={() => actionPlan({ action: "initialiser" }, "{n} compte(s) ajouté(s) depuis les écritures, les paramètres et les tiers.")}>Initialiser / compléter</button>
          <input className={champ} placeholder="Filtrer" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <label>Numéro<br /><input className={`${champ} w-28`} value={nouveau.numero} onChange={(e) => setNouveau({ ...nouveau, numero: e.target.value.replace(/\D/g, "") })} /></label>
          <label>Intitulé<br /><input className={`${champ} w-72`} value={nouveau.intitule} onChange={(e) => setNouveau({ ...nouveau, intitule: e.target.value })} /></label>
          <button disabled={nouveau.numero.length < 3 || !nouveau.intitule} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={async () => { await actionPlan({ action: "creer", ...nouveau }, "Compte créé."); setNouveau({ numero: "", intitule: "" }); }}>Créer le compte</button>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {liste.slice(0, 300).map((c) => (
              <tr key={c.id} className={`border-t border-slate-100 ${c.actif ? "" : "text-slate-400"}`}>
                <td className="w-28">{c.numero}</td><td>{c.intitule}</td>
                <td className="text-right"><button className="text-xs underline" onClick={() => actionPlan({ action: "modifier", id: c.id, actif: !c.actif }, c.actif ? "Compte désactivé." : "Compte réactivé.")}>{c.actif ? "désactiver" : "réactiver"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {liste.length > 300 && <p className="text-xs text-slate-500">300 premiers comptes affichés : affinez le filtre.</p>}
      </div>
      <DroitsDossier clientId={clientId} signaler={signaler} />
    </div>
  );
}
