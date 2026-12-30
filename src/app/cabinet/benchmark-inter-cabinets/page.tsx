"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { Users } from "lucide-react";
import { appel, champ, dateFr, Pastille, SelecteurClient, Vide, type ClientCourt } from "@/components/financement/ui";
import type { Position } from "@/lib/benchmark/portefeuille";

type Etat = { adhesion: boolean; depuis: string | null; seuils: { cabinets: number; dossiers: number }; clients?: ClientCourt[] };
type Resultat = Etat & { exercice?: string; secteur?: string | null; dossiers?: number; cabinets?: number | null; suffisant?: boolean; positions?: Position[]; erreur?: string };
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)} %`);
const TON: Record<Position["appreciation"], ["vert" | "bleu" | "rouge" | "gris", string]> = {
  favorable: ["vert", "Parmi les meilleurs"], dans_la_norme: ["bleu", "Dans la norme"], a_surveiller: ["rouge", "À surveiller"], insuffisant: ["gris", "Pas assez de pairs"],
};

export default function BenchmarkInterCabinetsPage() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(String(new Date().getFullYear() - 1));
  const [res, setRes] = useState<Resultat | null>(null);
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    const e = await appel<Etat>("/api/benchmark/inter-cabinets");
    setEtat(e); setClients(e.clients ?? []);
  }, []);
  useEffect(() => { charger().catch((e: Error) => toast.error(e.message)); }, [charger]);

  async function action(a: "adherer" | "rafraichir" | "retirer") {
    if (a === "retirer" && !window.confirm("Retirer l'adhésion supprime toutes les contributions du cabinet au référentiel. Continuer ?")) return;
    setOccupe(true);
    try {
      const r = await appel<{ contributions?: number; supprimees?: number }>("/api/benchmark/inter-cabinets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: a, exercice }) });
      toast.success(a === "retirer" ? `Adhésion retirée (${r.supprimees ?? 0} contribution(s) supprimée(s)).` : `${r.contributions ?? 0} dossier(s) ${exercice} versé(s) au référentiel, sans nom ni montant exact.`);
      setRes(null); await charger();
    } catch (e) { toast.error((e as Error).message); } finally { setOccupe(false); }
  }

  async function comparer() {
    if (!clientId) return;
    setOccupe(true);
    try { setRes(await appel<Resultat>(`/api/benchmark/inter-cabinets?clientId=${clientId}&exercice=${exercice}`)); }
    catch (e) { toast.error((e as Error).message); } finally { setOccupe(false); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Users className="h-6 w-6" /> Référentiel anonyme inter-cabinets</h1>
        <p className="mt-1 text-sm text-muted-foreground">Comparer un dossier aux dossiers du même secteur suivis par d&apos;autres cabinets, sans jamais voir ni montrer qui ils sont. Adhésion volontaire : seuls les cabinets qui contribuent consultent.</p>
      </header>

      <section className="rounded-xl border border-border p-4 text-sm">
        <h2 className="font-semibold">Ce qui est partagé</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Pour chaque dossier dont le secteur est renseigné : taux de marge brute, poids du personnel, poids des charges externes, taux de résultat, tranche de chiffre d&apos;affaires, secteur, pays et exercice.</li>
          <li>Jamais le nom, le NINEA, les écritures ni le montant exact du chiffre d&apos;affaires ; l&apos;identifiant du dossier est remplacé par une empreinte.</li>
          <li>Aucun résultat n&apos;est affiché sous {etat?.seuils.cabinets ?? 5} cabinets et {etat?.seuils.dossiers ?? 10} dossiers comparables. Le retrait supprime immédiatement toutes les contributions du cabinet.</li>
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {etat?.adhesion ? <Pastille ton="vert">Le cabinet contribue depuis le {dateFr(etat.depuis)}</Pastille> : <Pastille>Le cabinet ne contribue pas</Pastille>}
          <label className="text-xs">Exercice <input className={`${champ} w-24`} value={exercice} onChange={(e) => setExercice(e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
          {etat && !etat.adhesion && <button type="button" disabled={occupe} onClick={() => void action("adherer")} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50">Adhérer et contribuer (administrateur)</button>}
          {etat?.adhesion && <button type="button" disabled={occupe} onClick={() => void action("rafraichir")} className="rounded-lg border border-border px-3 py-2 disabled:opacity-50">Mettre à jour la contribution {exercice}</button>}
          {etat?.adhesion && <button type="button" disabled={occupe} onClick={() => void action("retirer")} className="rounded-lg border border-rose-300 px-3 py-2 text-rose-700 disabled:opacity-50">Retirer l&apos;adhésion</button>}
        </div>
      </section>

      {etat?.adhesion && (
        <section className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1"><SelecteurClient clients={clients} valeur={clientId} onChange={setClientId} /></div>
            <button type="button" disabled={!clientId || occupe} onClick={() => void comparer()} className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50">Comparer</button>
          </div>
          {res?.erreur && <Vide>{res.erreur}</Vide>}
          {res && !res.erreur && !res.suffisant && <Vide>Pas encore assez de dossiers comparables pour le secteur « {res.secteur} » en {res.exercice} ({res.dossiers ?? 0} dossier(s) d&apos;autres cabinets). Les résultats apparaîtront quand le référentiel atteindra les seuils d&apos;anonymat.</Vide>}
          {res?.suffisant && (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-2">Indicateur</th><th>Dossier</th><th>1er quartile</th><th>Médiane</th><th>3e quartile</th><th>Position</th></tr></thead>
              <tbody>
                {res.positions?.map((p) => (
                  <tr key={p.cle} className="border-t border-border"><td className="py-2">{p.libelle}</td><td>{pct(p.valeur)}</td><td>{pct(p.q1)}</td><td>{pct(p.mediane)}</td><td>{pct(p.q3)}</td><td><Pastille ton={TON[p.appreciation][0]}>{TON[p.appreciation][1]}</Pastille></td></tr>
                ))}
              </tbody>
              <caption className="caption-bottom pt-2 text-left text-xs text-muted-foreground">{res.dossiers} dossiers de {res.cabinets} cabinets du secteur « {res.secteur} », exercice {res.exercice}. Ratios calculés sur les écritures comptabilisées de chaque cabinet, non audités.</caption>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
