"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { libelleMois, moisSuivant } from "@/lib/payroll/periode";
import { confirmer } from "@/components/ui/Confirmation";

type Echeance = { mois: string; montant: number; retenu?: number; payslipId?: string | null };
type Avance = { id: string; employeeId: string; type: string; libelle: string; dateOctroi: string; montant: number; echeancier: Echeance[]; statut: string; modeVersement: string | null; notes: string | null; solde: { total: number; retenu: number; restant: number } };
type Retenue = { id: string; employeeId: string; type: string; libelle: string; beneficiaire: string | null; reference: string | null; mode: string; valeur: number; plafondTotal: number | null; cumulRetenu: number; debut: string; fin: string | null; statut: string };
type D = { client: { id: string; companyName: string | null; firstName: string | null; lastName: string | null }; employes: { id: string; firstName: string; lastName: string; baseSalary: number }[]; avances: Avance[]; retenues: Retenue[] };
type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };

const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const bouton = "rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const TYPES: Record<string, string> = { ACOMPTE: "Acompte", AVANCE: "Avance", PRET: "Prêt", SAISIE: "Saisie-arrêt", CESSION: "Cession de salaire", AUTRE: "Autre retenue" };
const STATUTS: Record<string, string> = { EN_COURS: "En cours", SOLDE: "Soldé", ANNULE: "Annulé", SUSPENDU: "Suspendu", ACTIVE: "Active", SUSPENDUE: "Suspendue", TERMINEE: "Terminée" };
const moisCourant = () => new Date().toISOString().slice(0, 7);

export default function AvancesRetenuesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [fa, setFa] = useState({ employeeId: "", type: "AVANCE", montant: "", dateOctroi: new Date().toISOString().slice(0, 10), nombreEcheances: "3", premierMois: moisCourant(), libelle: "", modeVersement: "", notes: "" });
  const [fr, setFr] = useState({ employeeId: "", type: "SAISIE", libelle: "", beneficiaire: "", reference: "", mode: "MONTANT", valeur: "", plafondTotal: "", debut: moisCourant(), fin: "" });

  useEffect(() => {
    fetch("/api/clients?interne=1&limit=1000").then((r) => r.json()).then((x) => setClients(x.clients ?? x.data ?? [])).catch(() => undefined);
    const id = new URLSearchParams(window.location.search).get("clientId");
    if (id) setClientId(id);
  }, []);
  const charger = useCallback(async () => {
    if (!clientId) return;
    const r = await fetch(`/api/payroll/avances?clientId=${clientId}`);
    const x = await r.json().catch(() => ({}));
    if (r.ok) setD(x); else setMsg({ t: x.error ?? "Chargement impossible.", ok: false });
  }, [clientId]);
  useEffect(() => { void charger(); }, [charger]);

  const envoyer = async (url: string, methode: string, corps: unknown, ok: string) => {
    const r = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const x = await r.json().catch(() => ({}));
    setMsg(r.ok ? { t: ok, ok: true } : { t: x.error ?? "Action impossible.", ok: false });
    if (r.ok) void charger();
    return r.ok;
  };
  const nom = (id: string) => { const e = d?.employes.find((x) => x.id === id); return e ? `${e.firstName} ${e.lastName}` : "—"; };
  const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");
  const creerAvance = async () => {
    const ok = await envoyer("/api/payroll/avances", "POST", { clientId, employeeId: fa.employeeId, type: fa.type, montant: Number(fa.montant), dateOctroi: fa.dateOctroi, nombreEcheances: Number(fa.nombreEcheances) || 1, premierMois: fa.premierMois, libelle: fa.libelle || undefined, modeVersement: fa.modeVersement || undefined, notes: fa.notes || undefined }, "Enregistré : les retenues seront faites automatiquement sur les bulletins des mois prévus.");
    if (ok) setFa({ ...fa, montant: "", libelle: "", notes: "" });
  };
  const creerRetenue = async () => {
    const ok = await envoyer("/api/payroll/retenues", "POST", { clientId, employeeId: fr.employeeId, type: fr.type, libelle: fr.libelle, beneficiaire: fr.beneficiaire || undefined, reference: fr.reference || undefined, mode: fr.mode, valeur: Number(fr.valeur), plafondTotal: fr.plafondTotal ? Number(fr.plafondTotal) : null, debut: fr.debut, fin: fr.fin || null }, "Retenue enregistrée.");
    if (ok) setFr({ ...fr, libelle: "", beneficiaire: "", reference: "", valeur: "", plafondTotal: "" });
  };
  const apercu = fa.montant && Number(fa.nombreEcheances) > 0 ? Math.round(Number(fa.montant) / (fa.type === "ACOMPTE" ? 1 : Number(fa.nombreEcheances))) : 0;

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <header>
        <Link href={`/payroll${clientId ? `?clientId=${clientId}` : ""}`} className="text-sm text-primary">← Paie</Link>
        <h1 className="page-title">Acomptes, avances, prêts et retenues</h1>
        <p className="page-subtitle">Les échéances sont retenues automatiquement sur le net des bulletins des mois prévus, sans changer l&apos;impôt ni les cotisations. Si le net ne suffit pas, le reste est reporté et signalé.</p>
      </header>
      <select className={`${champ} max-w-md`} value={clientId} onChange={(e) => { setClientId(e.target.value); setD(null); }}><option value="">Choisir le dossier employeur…</option>{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{msg.t}</p>}

      {d && (<>
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Accorder un acompte, une avance ou un prêt</h2>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="text-xs font-semibold text-muted-foreground">Salarié<select className={`${champ} mt-1`} value={fa.employeeId} onChange={(e) => setFa({ ...fa, employeeId: e.target.value })}><option value="">—</option>{d.employes.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted-foreground">Type<select className={`${champ} mt-1`} value={fa.type} onChange={(e) => setFa({ ...fa, type: e.target.value })}><option value="ACOMPTE">Acompte (retenu en une fois)</option><option value="AVANCE">Avance sur salaire</option><option value="PRET">Prêt</option></select></label>
            <label className="text-xs font-semibold text-muted-foreground">Montant<input type="number" className={`${champ} mt-1`} value={fa.montant} onChange={(e) => setFa({ ...fa, montant: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Versé le<input type="date" className={`${champ} mt-1`} value={fa.dateOctroi} onChange={(e) => setFa({ ...fa, dateOctroi: e.target.value })} /></label>
            {fa.type !== "ACOMPTE" && <label className="text-xs font-semibold text-muted-foreground">Nombre de mensualités<input type="number" min={1} max={120} className={`${champ} mt-1`} value={fa.nombreEcheances} onChange={(e) => setFa({ ...fa, nombreEcheances: e.target.value })} /></label>}
            <label className="text-xs font-semibold text-muted-foreground">{fa.type === "ACOMPTE" ? "Retenu sur la paie de" : "Première retenue sur la paie de"}<input type="month" className={`${champ} mt-1`} value={fa.premierMois} onChange={(e) => setFa({ ...fa, premierMois: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Versé par<select className={`${champ} mt-1`} value={fa.modeVersement} onChange={(e) => setFa({ ...fa, modeVersement: e.target.value })}><option value="">—</option>{["Espèces", "Chèque", "Virement", "Wave", "Orange Money", "Free Money"].map((m) => <option key={m}>{m}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted-foreground">Libellé (facultatif)<input className={`${champ} mt-1`} value={fa.libelle} onChange={(e) => setFa({ ...fa, libelle: e.target.value })} /></label>
          </div>
          {apercu > 0 && <p className="text-sm text-muted-foreground">{fa.type === "ACOMPTE" ? `${fmt(apercu)} F retenus sur la paie de ${libelleMois(fa.premierMois)}.` : `${fa.nombreEcheances} mensualités d'environ ${fmt(apercu)} F, de ${libelleMois(fa.premierMois)} à ${libelleMois(moisSuivant(fa.premierMois, Number(fa.nombreEcheances) - 1))}.`}</p>}
          <button className={bouton} disabled={!fa.employeeId || !Number(fa.montant)} onClick={() => void creerAvance()}>Enregistrer</button>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-border bg-card">
          <h2 className="p-4 pb-0 font-bold">Acomptes, avances et prêts</h2>
          {!d.avances.length ? <p className="p-4 text-sm text-muted-foreground">Aucun.</p> : <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Salarié</th><th className="p-3">Nature</th><th className="p-3">Versé le</th><th className="p-3 text-right">Montant</th><th className="p-3 text-right">Retenu</th><th className="p-3 text-right">Restant</th><th className="p-3">Statut</th><th className="p-3" /></tr></thead>
            <tbody>{d.avances.map((a) => (
              <Fragment key={a.id}>
                <tr className="border-t border-border">
                  <td className="p-3 font-semibold">{nom(a.employeeId)}</td><td className="p-3">{a.libelle}</td><td className="p-3">{new Date(a.dateOctroi).toLocaleDateString("fr-FR")}</td>
                  <td className="p-3 text-right tabular-nums">{fmt(a.montant)}</td><td className="p-3 text-right tabular-nums">{fmt(a.solde.retenu)}</td><td className="p-3 text-right font-semibold tabular-nums">{fmt(a.solde.restant)}</td>
                  <td className="p-3">{STATUTS[a.statut] ?? a.statut}</td>
                  <td className="p-3"><button className="text-xs font-bold text-primary" onClick={() => setOuvert(ouvert === a.id ? null : a.id)}>{ouvert === a.id ? "Fermer" : "Échéancier"}</button></td>
                </tr>
                {ouvert === a.id && (
                  <tr className="bg-muted/30"><td colSpan={8} className="p-4">
                    <div className="flex flex-wrap gap-2">{a.echeancier.map((e, i) => <span key={i} className={`rounded-lg border px-2 py-1 text-xs ${(e.retenu ?? 0) >= e.montant ? "border-emerald-300 bg-emerald-50" : (e.retenu ?? 0) > 0 ? "border-amber-300 bg-amber-50" : "border-border"}`}>{libelleMois(e.mois)} : {fmt(e.montant)}{e.retenu ? ` (retenu ${fmt(e.retenu)}${e.payslipId?.startsWith("DIRECT") ? ", remboursé directement" : ""})` : ""}</span>)}</div>
                    {["EN_COURS", "SUSPENDU"].includes(a.statut) && <div className="mt-3 flex flex-wrap gap-3 text-xs">
                      {a.statut === "EN_COURS" ? <button className="font-bold text-amber-700" onClick={() => void envoyer(`/api/payroll/avances/${a.id}`, "PATCH", { action: "SUSPENDRE" }, "Retenues suspendues.")}>Suspendre les retenues</button> : <button className="font-bold text-primary" onClick={() => void envoyer(`/api/payroll/avances/${a.id}`, "PATCH", { action: "REPRENDRE" }, "Retenues reprises.")}>Reprendre les retenues</button>}
                      <button className="font-bold text-primary" onClick={() => { const n = Number(window.prompt("Répartir le restant dû sur combien de mensualités ?", "3")); const m = window.prompt("À partir de quel mois (AAAA-MM) ?", moisCourant()); if (n > 0 && m) void envoyer(`/api/payroll/avances/${a.id}`, "PATCH", { action: "REECHELONNER", nombre: n, aPartirDe: m }, "Échéancier réaménagé."); }}>Rééchelonner</button>
                      <button className="font-bold text-primary" onClick={() => { const m = Number(window.prompt(`Montant remboursé directement (restant ${fmt(a.solde.restant)} F)`, String(a.solde.restant))); const date = window.prompt("Date (AAAA-MM-JJ)", new Date().toISOString().slice(0, 10)); if (m > 0 && date) void envoyer(`/api/payroll/avances/${a.id}`, "PATCH", { action: "REMBOURSEMENT_DIRECT", montant: m, date }, "Remboursement enregistré."); }}>Remboursement direct</button>
                      {a.solde.retenu === 0 && <button className="font-bold text-red-700" onClick={async () => { if ((await confirmer("Annuler cette avance ?"))) void envoyer(`/api/payroll/avances/${a.id}`, "PATCH", { action: "ANNULER" }, "Avance annulée."); }}>Annuler</button>}
                    </div>}
                  </td></tr>
                )}
              </Fragment>
            ))}</tbody>
          </table>}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Retenue récurrente sur le net</h2>
          <p className="text-xs text-muted-foreground">Saisie-arrêt ou cession sur décision ou accord écrit, cotisation volontaire (mutuelle, tontine d&apos;entreprise…). Pour une saisie ou une cession, le respect de la quotité saisissable reste à vérifier par le cabinet.</p>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="text-xs font-semibold text-muted-foreground">Salarié<select className={`${champ} mt-1`} value={fr.employeeId} onChange={(e) => setFr({ ...fr, employeeId: e.target.value })}><option value="">—</option>{d.employes.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted-foreground">Nature<select className={`${champ} mt-1`} value={fr.type} onChange={(e) => setFr({ ...fr, type: e.target.value })}><option value="SAISIE">Saisie-arrêt</option><option value="CESSION">Cession de salaire</option><option value="AUTRE">Autre retenue</option></select></label>
            <label className="text-xs font-semibold text-muted-foreground">Libellé<input className={`${champ} mt-1`} value={fr.libelle} onChange={(e) => setFr({ ...fr, libelle: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Bénéficiaire / créancier<input className={`${champ} mt-1`} value={fr.beneficiaire} onChange={(e) => setFr({ ...fr, beneficiaire: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Calcul<select className={`${champ} mt-1`} value={fr.mode} onChange={(e) => setFr({ ...fr, mode: e.target.value })}><option value="MONTANT">Montant fixe par mois</option><option value="POURCENT_NET">Pourcentage du net</option></select></label>
            <label className="text-xs font-semibold text-muted-foreground">{fr.mode === "MONTANT" ? "Montant mensuel" : "Pourcentage"}<input type="number" className={`${champ} mt-1`} value={fr.valeur} onChange={(e) => setFr({ ...fr, valeur: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Total à retenir (plafond)<input type="number" className={`${champ} mt-1`} value={fr.plafondTotal} onChange={(e) => setFr({ ...fr, plafondTotal: e.target.value })} placeholder="sans limite" /></label>
            <label className="text-xs font-semibold text-muted-foreground">Référence (décision, dossier)<input className={`${champ} mt-1`} value={fr.reference} onChange={(e) => setFr({ ...fr, reference: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">À partir de<input type="month" className={`${champ} mt-1`} value={fr.debut} onChange={(e) => setFr({ ...fr, debut: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Jusqu&apos;à (facultatif)<input type="month" className={`${champ} mt-1`} value={fr.fin} onChange={(e) => setFr({ ...fr, fin: e.target.value })} /></label>
          </div>
          <button className={bouton} disabled={!fr.employeeId || !fr.libelle || !Number(fr.valeur)} onClick={() => void creerRetenue()}>Enregistrer la retenue</button>
          {d.retenues.length > 0 && <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Salarié</th><th>Nature</th><th>Calcul</th><th className="text-right">Retenu</th><th>Période</th><th>Statut</th><th /></tr></thead>
            <tbody>{d.retenues.map((r) => <tr key={r.id} className="border-t border-border"><td className="py-2 font-semibold">{nom(r.employeeId)}</td><td>{TYPES[r.type]} — {r.libelle}{r.beneficiaire ? ` (${r.beneficiaire})` : ""}</td><td>{r.mode === "MONTANT" ? `${fmt(r.valeur)} F / mois` : `${r.valeur} % du net`}</td><td className="text-right tabular-nums">{fmt(r.cumulRetenu)}{r.plafondTotal ? ` / ${fmt(r.plafondTotal)}` : ""}</td><td>{libelleMois(r.debut)}{r.fin ? ` → ${libelleMois(r.fin)}` : ""}</td><td>{STATUTS[r.statut]}</td>
              <td className="text-xs">{r.statut === "ACTIVE" && <button className="font-bold text-amber-700" onClick={() => void envoyer(`/api/payroll/retenues/${r.id}`, "PATCH", { statut: "SUSPENDUE" }, "Retenue suspendue.")}>Suspendre</button>}{r.statut === "SUSPENDUE" && <button className="font-bold text-primary" onClick={() => void envoyer(`/api/payroll/retenues/${r.id}`, "PATCH", { statut: "ACTIVE" }, "Retenue reprise.")}>Reprendre</button>}{r.statut !== "TERMINEE" && <button className="ml-2 font-bold text-red-700" onClick={async () => { if ((await confirmer("Mettre fin à cette retenue ?"))) void envoyer(`/api/payroll/retenues/${r.id}`, "PATCH", { statut: "TERMINEE" }, "Retenue terminée."); }}>Terminer</button>}</td></tr>)}</tbody>
          </table>}
        </section>
      </>)}
    </main>
  );
}
