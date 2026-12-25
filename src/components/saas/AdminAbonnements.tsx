"use client";

import { useCallback, useEffect, useState } from "react";

type P = { id: string; cabinet: string; offre: string; periodicite: string; utilisateurs: number; montant: number; statut: string; message: string | null; referenceExterne: string; createdAt: string; numeroRecu?: string | null };
type D = { id: string; nom: string; raisonSociale: string | null; numeroOrdre: string | null; ordreDemandeAt: string };

/** Opérateurs : paiements d'abonnement reçus par Versus et demandes d'accès « cabinet de l'Ordre ». */
export function AdminAbonnements() {
  const [d, setD] = useState<{ paiements: P[]; demandesOrdre: D[]; encaisse: number } | null>(null);
  const [msg, setMsg] = useState("");
  const charger = useCallback(async () => { const r = await fetch("/api/admin/abonnements"); if (r.ok) setD(await r.json()); }, []);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return null;
  const action = async (corps: object, ok: string) => { const r = await fetch("/api/admin/abonnements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); const x = await r.json().catch(() => ({})); setMsg(r.ok ? x.message ?? ok : x.error ?? "Erreur."); void charger(); };
  return (
    <section className="max-w-6xl mx-auto px-6 py-6 space-y-4">
      <h2 className="text-lg font-bold">Abonnements payés par Versus — encaissé : {d.encaisse.toLocaleString("fr-FR")} XOF</h2>
      {msg && <p className="text-sm bg-gray-100 rounded p-2">{msg}</p>}
      {d.demandesOrdre.length > 0 && <div className="rounded border bg-white p-3 text-sm"><h3 className="font-semibold mb-1">Demandes « cabinet inscrit à l&apos;Ordre »</h3>{d.demandesOrdre.map((x) => <div key={x.id} className="flex gap-3 items-center border-t py-1"><span className="flex-1">{x.raisonSociale || x.nom} — n° {x.numeroOrdre ?? "?"} (le {new Date(x.ordreDemandeAt).toLocaleDateString("fr-FR")})</span><button className="underline text-emerald-700" onClick={() => action({ action: "ordre", cabinetId: x.id, accorde: true }, "Inscription vérifiée.")}>vérifiée</button><button className="underline text-red-600" onClick={() => action({ action: "ordre", cabinetId: x.id, accorde: false }, "Demande refusée.")}>refuser</button></div>)}</div>}
      <div className="rounded border bg-white overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500 bg-gray-50"><th className="p-2">Date</th><th>Cabinet</th><th>Offre</th><th>Utilisateurs</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
        <tbody>{d.paiements.map((p) => <tr key={p.id} className="border-t"><td className="p-2">{new Date(p.createdAt).toLocaleString("fr-FR")}</td><td>{p.cabinet}</td><td>{p.offre} {p.periodicite.toLowerCase()}</td><td>{p.utilisateurs}</td><td className="text-right">{p.montant.toLocaleString("fr-FR")}</td><td title={p.message ?? ""}>{p.statut}</td><td>{p.numeroRecu && <a className="underline mr-2" href={`/abonnement/recu/${p.id}`}>{p.numeroRecu}</a>}{p.statut === "EN_ATTENTE" && <button className="underline" onClick={() => action({ action: "verifier", paiementId: p.id }, "Vérification faite.")}>vérifier auprès de Versus</button>}</td></tr>)}
          {!d.paiements.length && <tr><td colSpan={7} className="p-3 text-gray-500">Aucun paiement pour l&apos;instant.</td></tr>}</tbody></table></div>
    </section>
  );
}
