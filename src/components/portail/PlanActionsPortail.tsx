"use client";

import { useCallback, useEffect, useState } from "react";

type Action = { id: string; recommandation: string; constat: string; responsable: string | null; echeance: string | null; statut: string; priorite: string | null; commentaireClient: string | null };
const STATUTS: Record<string, string> = { OUVERTE: "À faire", EN_COURS: "En cours", MISE_EN_OEUVRE: "Fait" };

export function PlanActionsPortail({ token, accent }: { token: string; accent: string }) {
  const [actions, setActions] = useState<Action[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const charger = useCallback(() => { fetch(`/api/portal/plan-actions?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => setActions(j.actions ?? [])).catch(() => setActions([])); }, [token]);
  useEffect(() => { charger(); }, [charger]);
  const maj = async (a: Action, statut: string) => {
    await fetch("/api/portal/plan-actions", { method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token }, body: JSON.stringify({ id: a.id, statut, commentaire: notes[a.id] ?? a.commentaireClient ?? "" }) });
    charger();
  };
  if (!actions) return <p className="text-sm text-[#64748B]">Chargement…</p>;
  if (!actions.length) return <p className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-sm text-[#475569]">Aucune action partagée par votre cabinet pour le moment.</p>;
  const faites = actions.filter((a) => a.statut === "MISE_EN_OEUVRE").length;
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-[#334155]">{faites} action(s) faite(s) sur {actions.length}</p>
      {actions.map((a) => (
        <div key={a.id} className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <p className="font-semibold">{a.recommandation}</p>
          <p className="text-xs text-[#64748B]">{a.constat}{a.responsable ? ` · ${a.responsable}` : ""}{a.echeance ? ` · avant le ${new Date(a.echeance).toLocaleDateString("fr-FR", { timeZone: "UTC" })}` : ""}</p>
          <textarea className="mt-2 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" rows={2} maxLength={2000} defaultValue={a.commentaireClient ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [a.id]: e.target.value }))} placeholder="Votre commentaire pour le cabinet" />
          <div className="mt-2 flex flex-wrap gap-2">{Object.entries(STATUTS).map(([k, v]) => <button key={k} onClick={() => maj(a, k)} className="rounded-lg border px-3 py-1.5 text-sm font-semibold" style={a.statut === k ? { background: accent, color: "#FFFFFF", borderColor: accent } : { borderColor: "#CBD5E1" }}>{v}</button>)}</div>
        </div>
      ))}
    </div>
  );
}
