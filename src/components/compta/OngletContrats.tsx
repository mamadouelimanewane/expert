"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Suivi = { coutsTotauxEstimes: number; coutsEngagesCumul: number; avancementManuel?: number | null; factureCumul: number };
type Situation = { avancement: number; caCumul: number; caExercice: number; margePrevue: number; margeCumul: number; ecartFacturation: number; perteTerminaison: number; alerte: string | null };
type ContratApi = { id: string; libelle: string; prixTotal: number; methode: "COUTS" | "TRAVAUX"; compteProduit: string; dateDebut: string; dateFin: string | null; statut: string; suivis: Record<string, Suivi>; situation: Situation | null; provisionComptabilisee: number; regularisationPassee: boolean };
type Donnees = { exercice: number; contrats: ContratApi[]; totaux: { caExercice: number; facturesAEtablir: number; produitsAvance: number; provisions: number }; comptes: Record<string, string> };

const vide = { libelle: "", prixTotal: 0, methode: "COUTS" as "COUTS" | "TRAVAUX", compteProduit: "705000", dateDebut: "", dateFin: "" };

/** Contrats à long terme : avancement, CA à l'avancement, factures à établir ou produits d'avance, perte à terminaison. */
export default function OngletContrats({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement?: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [n, setN] = useState(vide);
  const [saisies, setSaisies] = useState<Record<string, Suivi>>({});
  const charger = useCallback(async () => {
    const r = await appelApi(`/api/compta/contrats?clientId=${clientId}&exercice=${exercice}`, signaler);
    if (r) { setD(r); setSaisies(Object.fromEntries((r.contrats as ContratApi[]).map((c) => [c.id, c.suivis[String(exercice)] ?? c.suivis[String(exercice - 1)] ?? { coutsTotauxEstimes: 0, coutsEngagesCumul: 0, avancementManuel: null, factureCumul: 0 }]))); }
  }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => { const r = await appelApi("/api/compta/contrats", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (r) { signaler({ ok: true, texte: typeof ok === "string" ? ok : "" }); void charger(); surChangement?.(); } return r; };
  if (!d) return <LoadingState />;
  const maj = (id: string, k: keyof Suivi, v: number | null) => setSaisies({ ...saisies, [id]: { ...saisies[id], [k]: v } });

  return (
    <div className="space-y-4 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Contrats à long terme — situation au {exercice}</h3>
        <div className="grid gap-2 sm:grid-cols-4 text-xs">
          {[["CA de l'exercice à l'avancement", d.totaux.caExercice], ["Factures à établir", d.totaux.facturesAEtablir], ["Produits constatés d'avance", d.totaux.produitsAvance], ["Provisions pour perte à terminaison", d.totaux.provisions]].map(([l, v]) => <div key={l as string} className="rounded bg-slate-50 p-2"><p className="text-[11px] text-slate-500">{l}</p><p className="font-bold tabular-nums">{fmt(v as number) || "0"}</p></div>)}
        </div>
        <p className="text-xs text-slate-600">Le chiffre d&apos;affaires est reconnu à l&apos;avancement : coûts engagés rapportés aux coûts totaux estimés, ou avancement physique constaté. L&apos;écart avec la facturation donne des factures à établir ({d.comptes.factureAEtablir}) ou des produits constatés d&apos;avance ({d.comptes.produitAvance}), extournés à l&apos;ouverture de l&apos;exercice suivant. Une perte à terminaison probable est provisionnée en totalité ({d.comptes.provisionPerte}, compte à confirmer).</p>
      </section>

      {d.contrats.map((c) => {
        const s = saisies[c.id];
        const x = c.situation;
        return (
          <section key={c.id} className="rounded border border-slate-200 p-3 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-semibold">{c.libelle} <span className="font-normal text-slate-500">— prix {fmt(c.prixTotal)} · {c.methode === "COUTS" ? "avancement par les coûts" : "avancement physique"} · produit {c.compteProduit}{c.statut === "TERMINE" && " · terminé"}</span></h4>
              {c.statut !== "TERMINE" && <button type="button" className="text-xs underline text-slate-500" onClick={async () => { if ((await confirmer("Marquer ce contrat comme terminé ?"))) void poster({ action: "terminer", id: c.id }, "Contrat terminé."); }}>Marquer terminé</button>}
            </div>
            {s && (
              <div className="flex flex-wrap items-end gap-2 text-xs">
                <label>Coûts totaux estimés<br /><input type="number" min={0} className={`${champ} w-36`} value={s.coutsTotauxEstimes || ""} onChange={(e) => maj(c.id, "coutsTotauxEstimes", Number(e.target.value))} /></label>
                <label>Coûts engagés cumulés<br /><input type="number" min={0} className={`${champ} w-36`} value={s.coutsEngagesCumul || ""} onChange={(e) => maj(c.id, "coutsEngagesCumul", Number(e.target.value))} /></label>
                {c.methode === "TRAVAUX" && <label>Avancement physique (%)<br /><input type="number" min={0} max={100} className={`${champ} w-24`} value={s.avancementManuel ?? ""} onChange={(e) => maj(c.id, "avancementManuel", e.target.value === "" ? null : Number(e.target.value))} /></label>}
                <label>Facturé cumulé<br /><input type="number" min={0} className={`${champ} w-36`} value={s.factureCumul || ""} onChange={(e) => maj(c.id, "factureCumul", Number(e.target.value))} /></label>
                <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={() => poster({ action: "suivi", id: c.id, exercice, ...s }, "Suivi de l'exercice enregistré.")}>Enregistrer le suivi {exercice}</button>
              </div>
            )}
            {x ? (
              <>
                <table className="text-xs"><tbody>
                  {[["Avancement", `${x.avancement.toLocaleString("fr-FR")} %`], ["CA cumulé à l'avancement", fmt(x.caCumul)], [`CA de l'exercice ${exercice}`, fmt(x.caExercice) || "0"], ["Marge prévue à terminaison", fmt(x.margePrevue) || "0"], ["Marge cumulée", fmt(x.margeCumul) || "0"], [x.ecartFacturation >= 0 ? "Factures à établir" : "Produits constatés d'avance", fmt(Math.abs(x.ecartFacturation)) || "0"], ["Provision pour perte à terminaison", `${fmt(x.perteTerminaison) || "0"} (comptabilisée : ${fmt(c.provisionComptabilisee) || "0"})`]].map(([l, v]) => <tr key={l}><td className="pr-4 text-slate-600">{l}</td><td className="text-right tabular-nums">{v}</td></tr>)}
                </tbody></table>
                {x.alerte && <p className="text-xs text-red-700">{x.alerte}</p>}
                <button type="button" className="rounded bg-emerald-700 px-3 py-1.5 text-xs text-white disabled:opacity-50" disabled={c.regularisationPassee && Math.abs(x.perteTerminaison - c.provisionComptabilisee) < 0.01} onClick={async () => { const r = await poster({ action: "comptabiliser", id: c.id, exercice }, "Écritures de clôture créées en brouillon (journal OD)."); if (r && !r.ecritures?.length) signaler({ ok: true, texte: "Rien à comptabiliser : la facturation et la provision correspondent déjà." }); }}>Passer les écritures de clôture {exercice} (brouillon)</button>
              </>
            ) : <p className="text-xs text-slate-500">Saisissez le suivi de l&apos;exercice {exercice} pour calculer la situation.</p>}
          </section>
        );
      })}

      <section className="rounded border border-dashed border-slate-300 p-3 space-y-2">
        <h4 className="font-semibold">Nouveau contrat</h4>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label>Libellé<br /><input className={`${champ} w-64`} value={n.libelle} onChange={(e) => setN({ ...n, libelle: e.target.value })} placeholder="Construction immeuble R+4, Mermoz" /></label>
          <label>Prix total HT<br /><input type="number" min={0} className={`${champ} w-36`} value={n.prixTotal || ""} onChange={(e) => setN({ ...n, prixTotal: Number(e.target.value) })} /></label>
          <label>Avancement<br /><select className={champ} value={n.methode} onChange={(e) => setN({ ...n, methode: e.target.value as "COUTS" | "TRAVAUX" })}><option value="COUTS">Par les coûts engagés</option><option value="TRAVAUX">Avancement physique (%)</option></select></label>
          <label>Compte de produit<br /><input className={`${champ} w-24`} value={n.compteProduit} onChange={(e) => setN({ ...n, compteProduit: e.target.value.trim() })} /></label>
          <label>Début<br /><input type="date" className={champ} value={n.dateDebut} onChange={(e) => setN({ ...n, dateDebut: e.target.value })} /></label>
          <label>Fin prévue<br /><input type="date" className={champ} value={n.dateFin} onChange={(e) => setN({ ...n, dateFin: e.target.value })} /></label>
          <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50" disabled={n.libelle.length < 2 || n.prixTotal <= 0 || !n.dateDebut} onClick={async () => { if (await poster({ action: "creer", ...n, dateFin: n.dateFin || undefined }, "Contrat créé.")) setN(vide); }}>Créer</button>
        </div>
      </section>
    </div>
  );
}
