"use client";

import { useCallback, useEffect, useState } from "react";
import { confirmer } from "@/components/ui/Confirmation";

type P = { id: string; cabinet: string; offre: string; periodicite: string; utilisateurs: number; montant: number; statut: string; message: string | null; referenceExterne: string; createdAt: string; numeroRecu?: string | null; modeReglement?: string | null; annuleMotif?: string | null };
const MODES: Record<string, string> = { EN_LIGNE: "en ligne", VIREMENT: "virement", ESPECES: "espèces", CHEQUE: "chèque", MOBILE_MONEY: "Mobile Money" };
type D = { id: string; nom: string; raisonSociale: string | null; numeroOrdre: string | null; ordreDemandeAt: string };

/** Opérateurs : paiements d'abonnement reçus par Versus et demandes d'accès « cabinet de l'Ordre ». */
export function AdminAbonnements() {
  const [d, setD] = useState<{ paiements: P[]; demandesOrdre: D[]; encaisse: number; cabinets: { id: string; nom: string; raisonSociale: string | null }[] } | null>(null);
  const [hl, setHl] = useState({ cabinetId: "", offre: "PRO", periodicite: "MENSUEL", utilisateurs: "1", montant: "", mode: "VIREMENT", reference: "" });
  const [msg, setMsg] = useState("");
  const charger = useCallback(async () => { const r = await fetch("/api/admin/abonnements"); if (r.ok) setD(await r.json()); }, []);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return null;
  const action = async (corps: object, ok: string) => { const r = await fetch("/api/admin/abonnements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); const x = await r.json().catch(() => ({})); setMsg(r.ok ? x.message ?? ok : x.error ?? "Erreur."); void charger(); };
  return (
    <section className="max-w-6xl mx-auto px-6 py-6 space-y-4">
      <h2 className="text-lg font-bold">Paiements d&apos;abonnement — encaissé : {d.encaisse.toLocaleString("fr-FR")} XOF</h2>
      <details className="rounded border bg-white p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Enregistrer un règlement reçu hors ligne (virement, espèces, chèque, Mobile Money)</summary>
        <div className="mt-3 grid gap-2 md:grid-cols-4">
          <select className="border rounded px-2 py-1 md:col-span-2" value={hl.cabinetId} onChange={(e) => setHl({ ...hl, cabinetId: e.target.value })}><option value="">Cabinet…</option>{d.cabinets.map((c) => <option key={c.id} value={c.id}>{c.raisonSociale || c.nom}</option>)}</select>
          <select className="border rounded px-2 py-1" value={hl.offre} onChange={(e) => setHl({ ...hl, offre: e.target.value })}><option value="PRO">Pro</option><option value="GOLD">Gold</option></select>
          <select className="border rounded px-2 py-1" value={hl.periodicite} onChange={(e) => setHl({ ...hl, periodicite: e.target.value })}><option value="MENSUEL">1 mois</option><option value="ANNUEL">12 mois</option></select>
          <label className="text-xs text-gray-500">Utilisateurs<input type="number" min={1} className="block w-full border rounded px-2 py-1" value={hl.utilisateurs} onChange={(e) => setHl({ ...hl, utilisateurs: e.target.value })} /></label>
          <label className="text-xs text-gray-500">Montant reçu (vide = tarif)<input type="number" className="block w-full border rounded px-2 py-1" value={hl.montant} onChange={(e) => setHl({ ...hl, montant: e.target.value })} /></label>
          <label className="text-xs text-gray-500">Mode<select className="block w-full border rounded px-2 py-1" value={hl.mode} onChange={(e) => setHl({ ...hl, mode: e.target.value })}>{["VIREMENT", "ESPECES", "CHEQUE", "MOBILE_MONEY"].map((m) => <option key={m} value={m}>{MODES[m]}</option>)}</select></label>
          <label className="text-xs text-gray-500">Référence (remise, chèque…)<input className="block w-full border rounded px-2 py-1" value={hl.reference} onChange={(e) => setHl({ ...hl, reference: e.target.value })} /></label>
        </div>
        <button className="mt-2 rounded bg-emerald-700 px-3 py-1.5 text-white disabled:opacity-50" disabled={!hl.cabinetId} onClick={async () => { if ((await confirmer("Enregistrer ce règlement, émettre le reçu et activer l'abonnement ?"))) void action({ action: "horsLigne", cabinetId: hl.cabinetId, offre: hl.offre, periodicite: hl.periodicite, utilisateurs: Number(hl.utilisateurs) || 1, ...(hl.montant ? { montant: Number(hl.montant) } : {}), mode: hl.mode, ...(hl.reference ? { reference: hl.reference } : {}) }, "Règlement enregistré."); }}>Enregistrer et émettre le reçu</button>
      </details>
      {msg && <p className="text-sm bg-gray-100 rounded p-2">{msg}</p>}
      {d.demandesOrdre.length > 0 && <div className="rounded border bg-white p-3 text-sm"><h3 className="font-semibold mb-1">Demandes « cabinet inscrit à l&apos;Ordre »</h3>{d.demandesOrdre.map((x) => <div key={x.id} className="flex gap-3 items-center border-t py-1"><span className="flex-1">{x.raisonSociale || x.nom} — n° {x.numeroOrdre ?? "?"} (le {new Date(x.ordreDemandeAt).toLocaleDateString("fr-FR")})</span><button className="underline text-emerald-700" onClick={() => action({ action: "ordre", cabinetId: x.id, accorde: true }, "Inscription vérifiée.")}>vérifiée</button><button className="underline text-red-600" onClick={() => action({ action: "ordre", cabinetId: x.id, accorde: false }, "Demande refusée.")}>refuser</button></div>)}</div>}
      <div className="rounded border bg-white overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-500 bg-gray-50"><th className="p-2">Date</th><th>Cabinet</th><th>Offre</th><th>Utilisateurs</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
        <tbody>{d.paiements.map((p) => <tr key={p.id} className="border-t"><td className="p-2">{new Date(p.createdAt).toLocaleString("fr-FR")}</td><td>{p.cabinet}</td><td>{p.offre} {p.periodicite.toLowerCase()}</td><td>{p.utilisateurs}</td><td className="text-right">{p.montant.toLocaleString("fr-FR")}</td><td title={p.message ?? p.annuleMotif ?? ""}>{p.statut}{p.modeReglement && p.modeReglement !== "EN_LIGNE" ? <span className="block text-xs text-gray-500">{MODES[p.modeReglement] ?? p.modeReglement}</span> : null}</td><td>{p.numeroRecu && <a className="underline mr-2" href={`/abonnement/recu/${p.id}`}>{p.numeroRecu}</a>}{p.statut === "EN_ATTENTE" && <button className="underline" onClick={() => action({ action: "verifier", paiementId: p.id }, "Vérification faite.")}>vérifier auprès de Versus</button>}{p.statut === "PAYE" && <button className="underline text-red-700" onClick={() => { const motif = window.prompt("Motif de l'annulation ou du remboursement (la période payée sera retirée de l'abonnement) :"); if (motif && motif.trim().length >= 3) void action({ action: "annuler", paiementId: p.id, motif }, "Paiement annulé."); }}>annuler</button>}</td></tr>)}
          {!d.paiements.length && <tr><td colSpan={7} className="p-3 text-gray-500">Aucun paiement pour l&apos;instant.</td></tr>}</tbody></table></div>
    </section>
  );
}
