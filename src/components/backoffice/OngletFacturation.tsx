"use client";

import { useCallback, useEffect, useState } from "react";
import { appeler, dt, xof } from "./outils";

type Cab = { id: string; nom: string; raisonSociale: string | null; plan: string; statut?: string; abonnementFin: string | null; periodicite: string | null; lastPaidAt?: string | null };
type Code = { id: string; code: string; description: string; pourcentage: number; offre: string | null; periodicite: string | null; fin: string | null; utilisationsMax: number | null; actif: boolean; utilisations: number; remises: number; encaisse: number };
type D = { impayes: Cab[]; expirant: Cab[]; codes: Code[]; recharges: { id: string; cabinet: string; credits: number; montantXof: number; createdAt: string }[]; consommationIA: { cabinetId: string | null; cabinet: string; credits: number; bonus: number }[]; email: boolean };
const LIB: Record<string, string> = { STARTER: "Gratuit", PRO: "Pro", PREMIUM: "Gold" };

/** Facturation de la plateforme : impayés, échéances, codes promo, crédits IA. */
export function OngletFacturation() {
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState("");
  const [c, setC] = useState({ code: "", description: "", pourcentage: 10, offre: "", periodicite: "", fin: "", utilisationsMax: "" });
  const charger = useCallback(async () => { const r = await appeler<D>("/api/backoffice/facturation"); if (r.ok) setD(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { const r = await appeler("/api/backoffice/facturation", corps); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); return r.ok; };
  if (!d) return null;
  const nom = (x: Cab) => x.raisonSociale || x.nom;
  return (
    <div className="mt-6 space-y-4 text-sm">
      {msg && <p className="rounded bg-slate-100 p-2">{msg}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded border bg-white p-4">
          <h3 className="mb-2 font-semibold">Impayés ({d.impayes.length})</h3>
          <table className="w-full text-xs"><tbody>{d.impayes.map((x) => <tr key={x.id} className="border-t"><td className="py-1">{nom(x)}</td><td>{LIB[x.plan] ?? x.plan} {x.periodicite?.toLowerCase()}</td><td className="text-red-700">échu le {dt(x.abonnementFin)}</td><td><button className="underline" onClick={() => void agir({ action: "relancer", cabinetId: x.id })}>relancer</button></td></tr>)}{!d.impayes.length && <tr><td className="text-slate-500">Aucun impayé.</td></tr>}</tbody></table>
        </section>
        <section className="rounded border bg-white p-4">
          <h3 className="mb-2 font-semibold">Échéances des 15 prochains jours ({d.expirant.length})</h3>
          <table className="w-full text-xs"><tbody>{d.expirant.map((x) => <tr key={x.id} className="border-t"><td className="py-1">{nom(x)}</td><td>{LIB[x.plan] ?? x.plan} {x.periodicite?.toLowerCase()}</td><td>le {dt(x.abonnementFin)}</td></tr>)}{!d.expirant.length && <tr><td className="text-slate-500">Aucune échéance proche.</td></tr>}</tbody></table>
        </section>
      </div>

      <section className="rounded border bg-white p-4 space-y-2">
        <h3 className="font-semibold">Codes promo</h3>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <input className="w-32 rounded border p-1 uppercase" placeholder="CODE" value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} />
          <input className="w-56 rounded border p-1" placeholder="Description (ex. salon de l'Ordre 2027)" value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} />
          <label>Remise % <input type="number" min={1} max={100} className="w-16 rounded border p-1" value={c.pourcentage} onChange={(e) => setC({ ...c, pourcentage: Number(e.target.value) })} /></label>
          <select className="rounded border p-1" value={c.offre} onChange={(e) => setC({ ...c, offre: e.target.value })}><option value="">Toutes offres</option><option value="PRO">Pro</option><option value="GOLD">Gold</option></select>
          <select className="rounded border p-1" value={c.periodicite} onChange={(e) => setC({ ...c, periodicite: e.target.value })}><option value="">Mensuel et annuel</option><option value="MENSUEL">Mensuel</option><option value="ANNUEL">Annuel</option></select>
          <label>Jusqu&apos;au <input type="date" className="rounded border p-1" value={c.fin} onChange={(e) => setC({ ...c, fin: e.target.value })} /></label>
          <input type="number" min={1} className="w-28 rounded border p-1" placeholder="Utilisations max" value={c.utilisationsMax} onChange={(e) => setC({ ...c, utilisationsMax: e.target.value })} />
          <button className="rounded bg-slate-900 px-3 py-1 text-white" onClick={async () => { if (await agir({ action: "code", code: c.code, description: c.description, pourcentage: c.pourcentage, offre: c.offre || null, periodicite: c.periodicite || null, fin: c.fin ? new Date(`${c.fin}T23:59:59Z`).toISOString() : null, utilisationsMax: c.utilisationsMax ? Number(c.utilisationsMax) : null })) setC({ code: "", description: "", pourcentage: 10, offre: "", periodicite: "", fin: "", utilisationsMax: "" }); }}>Créer</button>
        </div>
        <table className="w-full text-xs"><tbody>{d.codes.map((x) => <tr key={x.id} className={`border-t ${x.actif ? "" : "text-slate-400"}`}><td className="py-1 font-mono">{x.code}</td><td>{x.description}</td><td>−{x.pourcentage} %{x.offre ? ` · ${LIB[x.offre === "GOLD" ? "PREMIUM" : "PRO"]}` : ""}{x.periodicite ? ` · ${x.periodicite.toLowerCase()}` : ""}</td><td>{x.fin ? `jusqu'au ${dt(x.fin)}` : "sans fin"}</td><td>{x.utilisations}{x.utilisationsMax ? `/${x.utilisationsMax}` : ""} utilisation(s) · {xof(x.remises)} de remise · {xof(x.encaisse)} encaissés</td><td><button className="underline" onClick={() => void agir({ action: "basculerCode", id: x.id, actif: !x.actif })}>{x.actif ? "désactiver" : "réactiver"}</button></td></tr>)}{!d.codes.length && <tr><td className="text-slate-500">Aucun code.</td></tr>}</tbody></table>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded border bg-white p-4">
          <h3 className="mb-2 font-semibold">Recharges de crédits IA à confirmer</h3>
          <table className="w-full text-xs"><tbody>{d.recharges.map((r) => <tr key={r.id} className="border-t"><td className="py-1">{dt(r.createdAt)}</td><td>{r.cabinet}</td><td>{r.credits.toLocaleString("fr-FR")} crédits</td><td>{xof(r.montantXof)}</td><td><button className="underline" onClick={() => { const ref = prompt("Référence du paiement reçu :"); if (ref) void agir({ action: "confirmerRecharge", id: r.id, reference: ref }); }}>confirmer le paiement</button></td></tr>)}{!d.recharges.length && <tr><td className="text-slate-500">Aucune recharge en attente.</td></tr>}</tbody></table>
        </section>
        <section className="rounded border bg-white p-4">
          <h3 className="mb-2 font-semibold">Consommation IA du mois</h3>
          <table className="w-full text-xs"><tbody>{d.consommationIA.map((x) => <tr key={x.cabinetId ?? "plateforme"} className="border-t"><td className="py-1">{x.cabinet}</td><td>{x.credits.toLocaleString("fr-FR")} crédits</td><td>bonus {x.bonus.toLocaleString("fr-FR")}</td><td>{x.cabinetId && <button className="underline" onClick={() => { const n = Number(prompt("Nombre de crédits IA à offrir :", "1000")); if (!n) return; const motif = prompt("Motif (geste commercial, incident…) :"); if (motif) void agir({ action: "offrirCredits", cabinetId: x.cabinetId, credits: n, motif }); }}>offrir des crédits</button>}</td></tr>)}{!d.consommationIA.length && <tr><td className="text-slate-500">Aucune consommation ce mois-ci.</td></tr>}</tbody></table>
        </section>
      </div>
    </div>
  );
}
