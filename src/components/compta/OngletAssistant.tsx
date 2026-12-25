"use client";

import { useState } from "react";
import { appelApi, type Message } from "./commun";

const EXEMPLES = ["Pourquoi le résultat baisse-t-il d'un mois à l'autre ?", "Quelles grosses dépenses n'ont pas de pièce ?", "Quels clients faut-il relancer en priorité ?", "Quels comptes dois-je revoir avant la clôture ?", "La TVA collectée est-elle cohérente avec le chiffre d'affaires ?"];

export default function OngletAssistant({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [question, setQuestion] = useState("");
  const [echanges, setEchanges] = useState<{ q: string; r: string }[]>([]);
  const [attente, setAttente] = useState(false);
  const demander = async (q: string) => {
    if (q.trim().length < 3) return;
    setAttente(true);
    const d = await appelApi("/api/compta/assistant", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, question: q }) });
    setAttente(false);
    if (d) { setEchanges([{ q, r: d.reponse }, ...echanges]); setQuestion(""); }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Posez une question sur le dossier : la réponse s&apos;appuie sur les écritures validées de l&apos;exercice {exercice} et les contrôles de révision. Chaque question consomme des crédits IA.</p>
      <div className="flex flex-wrap gap-1">{EXEMPLES.map((e) => <button key={e} className="text-xs rounded border border-slate-300 px-2 py-1" onClick={() => setQuestion(e)}>{e}</button>)}</div>
      <div className="flex gap-2">
        <textarea rows={2} className="flex-1 border border-slate-300 rounded p-2 text-sm" value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void demander(question); } }} placeholder="Votre question…" />
        <button disabled={attente || question.trim().length < 3} className="px-4 rounded bg-emerald-600 text-white text-sm disabled:opacity-50" onClick={() => demander(question)}>{attente ? "…" : "Demander"}</button>
      </div>
      {echanges.map((x, i) => (
        <div key={i} className="rounded border border-slate-200 p-3 text-sm space-y-1">
          <p className="font-medium">{x.q}</p>
          <p className="whitespace-pre-wrap text-slate-800">{x.r}</p>
        </div>
      ))}
      <p className="text-xs text-slate-500">Réponses indicatives à vérifier dans le journal ; les noms des tiers sont masqués si le service de secours est utilisé.</p>
    </div>
  );
}
