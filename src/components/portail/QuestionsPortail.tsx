"use client";

import { useCallback, useEffect, useState } from "react";

type Q = { id: string; date: string; libelle: string; piece: string | null; montant: number; messages: { id: string; texte: string; origine: string; createdAt: string }[] };

/** Questions du cabinet sur des opérations de la comptabilité, avec réponse du client. */
export function QuestionsPortail({ token }: { token: string }) {
  const [liste, setListe] = useState<Q[]>([]);
  const [reponses, setReponses] = useState<Record<string, string>>({});
  const [info, setInfo] = useState("");
  const charger = useCallback(() => { fetch("/api/portal/questions", { headers: { "x-portal-token": token } }).then((r) => r.json()).then((d) => setListe(d.questions ?? [])).catch(() => setListe([])); }, [token]);
  useEffect(() => { charger(); }, [charger]);
  if (!liste.length) return null;
  const repondre = async (id: string) => {
    const r = await fetch("/api/portal/questions", { method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token }, body: JSON.stringify({ ecritureId: id, texte: reponses[id] }) });
    setInfo(r.ok ? "Réponse envoyée à votre cabinet." : "La réponse n'a pas pu être envoyée.");
    if (r.ok) { setReponses({ ...reponses, [id]: "" }); charger(); }
  };
  return (
    <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-3">
      <h3 className="font-semibold text-sm">Questions de votre cabinet sur votre comptabilité ({liste.length})</h3>
      {liste.map((q) => (
        <div key={q.id} className="text-sm space-y-1 border-t border-[#FDE68A] pt-2">
          <div className="font-medium">{new Date(q.date).toLocaleDateString("fr-FR")} — {q.libelle} · {Math.round(q.montant).toLocaleString("fr-FR")} FCFA{q.piece ? ` · pièce ${q.piece}` : ""}</div>
          {q.messages.map((m) => <p key={m.id} className={m.origine === "CLIENT" ? "pl-4 text-[#047857]" : ""}>{m.origine === "CLIENT" ? "Vous" : "Cabinet"} : {m.texte}</p>)}
          <div className="flex gap-2"><input className="flex-1 border rounded px-2 py-1" placeholder="Votre réponse" value={reponses[q.id] ?? ""} onChange={(e) => setReponses({ ...reponses, [q.id]: e.target.value })} /><button disabled={!reponses[q.id]?.trim()} className="px-3 py-1 rounded bg-[#0F172A] text-white disabled:opacity-50" onClick={() => repondre(q.id)}>Répondre</button></div>
        </div>
      ))}
      {info && <p className="text-xs">{info}</p>}
    </div>
  );
}
