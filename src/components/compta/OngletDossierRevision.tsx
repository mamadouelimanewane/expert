"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, fmt, type Message } from "./commun";
import { LoadingState } from "@/components/ui/LoadingState";

type Feuille = { statut: string; travaux: string | null; conclusion: string | null; pointsOuverts: string[]; preparePar: string | null; prepareLe: string | null; revisePar: string | null; reviseLe: string | null; validePar: string | null; valideLe: string | null };
type Cycle = { code: string; libelle: string; objectifs: string; soldes: { compte: string; intitule: string; n: number; n1: number; variation: number; pct: number | null }[]; anomalies: { titre: string; gravite: string; detail: string }[]; feuille: Feuille | null };
const BADGE: Record<string, string> = { A_PREPARER: "bg-slate-100 text-slate-600", PREPARE: "bg-blue-100 text-blue-800", REVU: "bg-amber-100 text-amber-800", VALIDE: "bg-emerald-100 text-emerald-800" };
const LIB: Record<string, string> = { A_PREPARER: "À préparer", PREPARE: "Préparé", REVU: "Revu", VALIDE: "Validé" };
const jour = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR") : "");

export default function OngletDossierRevision({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [cycles, setCycles] = useState<Cycle[] | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [saisie, setSaisie] = useState<{ travaux: string; conclusion: string; points: string }>({ travaux: "", conclusion: "", points: "" });
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/revision-dossier?clientId=${clientId}&exercice=${exercice}`, signaler); if (d) setCycles(d.cycles); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const ouvrir = (c: Cycle) => { if (ouvert === c.code) { setOuvert(null); return; } setOuvert(c.code); setSaisie({ travaux: c.feuille?.travaux ?? "", conclusion: c.feuille?.conclusion ?? "", points: (c.feuille?.pointsOuverts ?? []).join("\n") }); };
  const poster = async (corps: object, ok: string) => {
    const d = await appelApi("/api/compta/revision-dossier", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, ...corps }) });
    if (d) { signaler({ ok: true, texte: ok }); void charger(); }
    return !!d;
  };
  const enregistrer = (cycle: string) => poster({ action: "enregistrer", cycle, travaux: saisie.travaux, conclusion: saisie.conclusion, pointsOuverts: saisie.points.split("\n").map((x) => x.trim()).filter(Boolean) }, "Feuille enregistrée.");
  if (!cycles) return <LoadingState />;
  const valides = cycles.filter((c) => c.feuille?.statut === "VALIDE").length;
  return (
    <div className="space-y-2">
      <p className="text-sm">{valides} cycle(s) validé(s) sur {cycles.length}. Chaque feuille est préparée, revue par une autre personne, puis validée par l&apos;expert-comptable.</p>
      {cycles.map((c) => {
        const st = c.feuille?.statut ?? "A_PREPARER";
        return (
          <div key={c.code} className="rounded border border-slate-200">
            <button className="w-full flex justify-between items-center p-3 text-left" onClick={() => ouvrir(c)}>
              <span className="font-medium text-sm">{c.libelle}{c.anomalies.length > 0 && <span className="ml-2 text-xs text-amber-700">{c.anomalies.length} point(s) détecté(s)</span>}</span>
              <span className={`text-xs rounded px-2 py-0.5 ${BADGE[st]}`}>{LIB[st]}</span>
            </button>
            {ouvert === c.code && (
              <div className="p-3 pt-0 space-y-2 text-sm">
                <p className="text-xs text-slate-600">{c.objectifs}</p>
                <table className="w-full text-xs">
                  <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé</th><th className="text-right">N</th><th className="text-right">N-1</th><th className="text-right">Variation</th><th className="text-right">%</th></tr></thead>
                  <tbody>{c.soldes.map((s) => <tr key={s.compte} className="border-t border-slate-100"><td>{s.compte}</td><td>{s.intitule}</td><td className="text-right">{fmt(s.n) || 0}</td><td className="text-right">{fmt(s.n1) || 0}</td><td className="text-right">{fmt(s.variation) || 0}</td><td className={`text-right ${s.pct !== null && Math.abs(s.pct) >= 30 ? "text-amber-700 font-medium" : ""}`}>{s.pct ?? "—"}</td></tr>)}</tbody>
                </table>
                {c.anomalies.length > 0 && <ul className="text-xs list-disc pl-5 text-amber-800">{c.anomalies.map((a) => <li key={a.titre}>{a.titre} : {a.detail}</li>)}</ul>}
                <label className="block">Travaux réalisés<textarea rows={3} className="w-full border border-slate-300 rounded p-2 text-sm" value={saisie.travaux} onChange={(e) => setSaisie({ ...saisie, travaux: e.target.value })} /></label>
                <label className="block">Points ouverts (un par ligne)<textarea rows={2} className="w-full border border-slate-300 rounded p-2 text-sm" value={saisie.points} onChange={(e) => setSaisie({ ...saisie, points: e.target.value })} /></label>
                <label className="block">Conclusion<textarea rows={2} className="w-full border border-slate-300 rounded p-2 text-sm" value={saisie.conclusion} onChange={(e) => setSaisie({ ...saisie, conclusion: e.target.value })} /></label>
                <div className="flex flex-wrap gap-2 items-center">
                  <button className="px-3 py-1.5 rounded border border-slate-300" onClick={() => enregistrer(c.code)}>Enregistrer</button>
                  {st === "A_PREPARER" && <button className="px-3 py-1.5 rounded bg-blue-700 text-white" onClick={async () => { if (await enregistrer(c.code)) void poster({ action: "visa", cycle: c.code, visa: "PREPARE" }, "Préparation visée."); }}>Viser « préparé »</button>}
                  {st === "PREPARE" && <button className="px-3 py-1.5 rounded bg-amber-600 text-white" onClick={() => poster({ action: "visa", cycle: c.code, visa: "REVU" }, "Revue visée.")}>Viser « revu »</button>}
                  {st === "REVU" && <button className="px-3 py-1.5 rounded bg-emerald-700 text-white" onClick={() => poster({ action: "visa", cycle: c.code, visa: "VALIDE" }, "Cycle validé.")}>Valider le cycle</button>}
                  {st !== "A_PREPARER" && <button className="text-xs underline" onClick={() => poster({ action: "visa", cycle: c.code, visa: "ROUVRIR" }, "Feuille rouverte.")}>rouvrir</button>}
                </div>
                {c.feuille && <p className="text-xs text-slate-500">{c.feuille.preparePar && `Préparé par ${c.feuille.preparePar} le ${jour(c.feuille.prepareLe)}. `}{c.feuille.revisePar && `Revu par ${c.feuille.revisePar} le ${jour(c.feuille.reviseLe)}. `}{c.feuille.validePar && `Validé par ${c.feuille.validePar} le ${jour(c.feuille.valideLe)}.`}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
