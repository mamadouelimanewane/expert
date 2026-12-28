"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, type Message } from "./commun";
import { LIBELLE_NIVEAU, type Cycle, type Reponse } from "@/lib/compta/controle-interne";
import { LoadingState } from "@/components/ui/LoadingState";

type Evaluation = { code: string; libelle: string; repondues: number; total: number; completes: boolean; niveau: keyof typeof LIBELLE_NIVEAU; faiblesses: { id: string; texte: string; risque: string; diligence: string; recommandation: string; commentaire: string }[] };
type Donnees = { exercice: number; cycles: Cycle[]; reponses: Record<string, Record<string, Reponse>>; evaluations: Evaluation[]; lettre: { points: unknown[]; texte: string } };
const COULEUR: Record<string, string> = { NON_EVALUE: "bg-slate-100 text-slate-600", FAIBLE: "bg-emerald-100 text-emerald-800", MODERE: "bg-amber-100 text-amber-800", ELEVE: "bg-red-100 text-red-800" };

/** Questionnaires de contrôle interne par cycle, faiblesses, diligences et lettre de recommandations. */
export default function OngletControleInterne({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [cycle, setCycle] = useState("VENTES");
  const [saisie, setSaisie] = useState<Record<string, Reponse>>({});
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/controle-interne?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  useEffect(() => { if (d) setSaisie(d.reponses[cycle] ?? {}); }, [d, cycle]);
  if (!d) return <LoadingState />;
  const c = d.cycles.find((x) => x.code === cycle)!;
  const ev = d.evaluations.find((x) => x.code === cycle)!;

  return (
    <div className="space-y-4 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Contrôle interne — exercice {exercice}</h3>
        <p className="text-xs text-slate-600">Une réponse « non » révèle une faiblesse : elle oriente les travaux de révision du cycle et alimente la lettre de recommandations. Questions génériques, à compléter selon l&apos;entreprise.</p>
        <div className="flex flex-wrap gap-2">
          {d.evaluations.map((e) => (
            <button key={e.code} type="button" onClick={() => setCycle(e.code)} className={`rounded border px-3 py-1.5 text-xs ${cycle === e.code ? "border-emerald-600 bg-emerald-50" : "border-slate-200"}`}>
              {e.libelle} <span className={`ml-1 rounded px-1.5 ${COULEUR[e.niveau]}`}>{LIBELLE_NIVEAU[e.niveau]}</span> <span className="text-slate-400">{e.repondues}/{e.total}</span>
            </button>))}
        </div>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h4 className="font-semibold">{c.libelle}</h4>
        {c.questions.map((q) => {
          const r = saisie[q.id];
          return (
            <div key={q.id} className="border-t border-slate-100 pt-2 space-y-1">
              <p>{q.texte}</p>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {(["OUI", "NON", "NA"] as const).map((v) => <label key={v} className="flex items-center gap-1"><input type="radio" name={q.id} checked={r?.reponse === v} onChange={() => setSaisie({ ...saisie, [q.id]: { ...r, reponse: v } })} />{v === "NA" ? "Sans objet" : v === "OUI" ? "Oui" : "Non"}</label>)}
                <input className={`${champ} flex-1 min-w-48`} placeholder="Commentaire, référence de la preuve" value={r?.commentaire ?? ""} onChange={(e) => setSaisie({ ...saisie, [q.id]: { reponse: r?.reponse ?? "OUI", commentaire: e.target.value } })} />
              </div>
              {r?.reponse === "NON" && <p className="text-xs text-red-800">Risque : {q.risque} — Diligence : {q.diligence}</p>}
            </div>
          );
        })}
        <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={async () => { const x = await appelApi("/api/compta/controle-interne", signaler, { method: "PUT", body: JSON.stringify({ clientId, exercice, cycle, reponses: saisie }) }); if (x) { signaler({ ok: true, texte: "Questionnaire enregistré." }); void charger(); } }}>Enregistrer le cycle</button>
        {ev.faiblesses.length > 0 && <p className="text-xs text-slate-600">{ev.faiblesses.length} faiblesse(s) : risque de contrôle {LIBELLE_NIVEAU[ev.niveau].toLowerCase()} sur ce cycle. Les diligences correspondantes sont à documenter dans la feuille de révision du cycle.</p>}
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h4 className="font-semibold">Lettre de recommandations (projet)</h4>
        {d.lettre.texte ? (
          <>
            <textarea readOnly className="h-64 w-full rounded border border-slate-300 p-2 font-mono text-xs" value={d.lettre.texte} />
            <button type="button" className="rounded border border-slate-300 px-3 py-1.5 text-xs" onClick={() => { void navigator.clipboard.writeText(d.lettre.texte).then(() => signaler({ ok: true, texte: "Projet de lettre copié." })); }}>Copier le texte</button>
            <p className="text-[11px] text-slate-500">Projet à relire et à adapter avant tout envoi au client.</p>
          </>
        ) : <p className="text-xs text-slate-500">Aucune faiblesse relevée pour l&apos;instant : la lettre se construit à partir des réponses « non ».</p>}
      </section>
    </div>
  );
}
