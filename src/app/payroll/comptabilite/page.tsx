"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, FileText } from "lucide-react";

type Ligne = { compte: string; libelle?: string; debit: number; credit: number };
type Ecriture = { id: string; statut: string; date: string } | null;
type Periode = {
  id: string; periodName: string; mois: string | null; statut: string; bulletins: number; dateParDefaut: string;
  totaux: { brut: number; impots: number; chargesSociales: number; taxes: number; avances: number; oppositions: number; net: number };
  lignes: Ligne[]; avertissements: string[]; salaires: Ecriture; paiementGlobal: Ecriture;
  reglements: { passes: number; aComptabiliser: number; regles: number };
  reversements: { poste: string; libelle: string; montant: number; ecriture: Ecriture }[];
};
type Parametres = { detail: boolean; parSalarie: boolean; auto: boolean; comptes: Record<string, string> };
type D = { client: { id: string; companyName: string | null; firstName: string | null; lastName: string | null; country: string }; comptes: Record<string, string>; parametres: Parametres; libellesComptes: Record<string, string>; defauts: Record<string, string>; periodes: Periode[]; avances: { id: string; nom: string; libelle: string; montant: number; dateOctroi: string; modeVersement: string | null; ecritureId: string | null }[] };
type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Rappro = { mois: { periode: string; mois: string; concordant: boolean; points: { libelle: string; paie: number; compta: number; ecart: number }[] }[] };

const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const champ = "rounded-lg border border-border bg-background px-3 py-2 text-sm";
const bouton = "rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const Etat = ({ e, vide }: { e: Ecriture; vide: string }) => e ? <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${e.statut === "VALIDEE" ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"}`}><CheckCircle2 className="h-3 w-3" />{e.statut === "VALIDEE" ? "validée" : "en brouillon"}</span> : <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"><Circle className="h-3 w-3" />{vide}</span>;

export default function PaieComptabilitePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [revers, setRevers] = useState<Record<string, { montant: string; date: string; compte: string }>>({});
  const [reglages, setReglages] = useState<Parametres | null>(null);
  const [rappro, setRappro] = useState<Rappro | null>(null);
  const exercice = new Date().getUTCFullYear();

  useEffect(() => {
    fetch("/api/clients?interne=1&limit=1000").then((r) => r.json()).then((x) => setClients(x.clients ?? x.data ?? [])).catch(() => undefined);
    const id = new URLSearchParams(window.location.search).get("clientId");
    if (id) setClientId(id);
  }, []);
  const charger = useCallback(async () => {
    if (!clientId) return;
    const r = await fetch(`/api/compta/paie?clientId=${clientId}`);
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg({ t: x.error ?? "Chargement impossible.", ok: false }); return; }
    setD(x); setReglages(x.parametres);
    const rp = await fetch(`/api/compta/rapprochement-paie?clientId=${clientId}&exercice=${exercice}`);
    setRappro(rp.ok ? await rp.json() : null);
  }, [clientId, exercice]);
  useEffect(() => { void charger(); }, [charger]);

  const action = async (corps: Record<string, unknown>, ok: string) => {
    const r = await fetch("/api/compta/paie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, ...corps }) });
    const x = await r.json().catch(() => ({}));
    const avert = [...(x.avertissements ?? []), ...(x.erreurs ?? [])].join(" ");
    setMsg(r.ok ? { t: `${ok}${x.creees != null ? ` (${x.creees} écriture(s))` : ""}${avert ? ` — ${avert}` : ""}`, ok: !x.erreurs?.length } : { t: x.error ?? "Action impossible.", ok: false });
    void charger();
  };
  const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <header>
        <Link href={`/payroll${clientId ? `?clientId=${clientId}` : ""}`} className="text-sm text-primary">← Paie</Link>
        <h1 className="page-title">Paie → comptabilité</h1>
        <p className="page-subtitle">Écritures de salaires détaillées par organisme, règlements des salaires, versements d&apos;avances et reversements aux organismes : chaque écriture part en brouillon dans le journal du dossier, n&apos;est jamais passée deux fois, et se valide dans la comptabilité.</p>
      </header>
      <select className={`${champ} w-full max-w-md`} value={clientId} onChange={(e) => { setClientId(e.target.value); setD(null); }}><option value="">Choisir le dossier…</option>{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{msg.t}</p>}

      {d && reglages && (<>
        <details className="rounded-2xl border border-border bg-card p-5">
          <summary className="cursor-pointer font-bold">Réglages de la liaison {reglages.auto ? "· comptabilisation automatique activée" : ""}</summary>
          <div className="mt-3 space-y-3">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={reglages.detail} onChange={(e) => setReglages({ ...reglages, detail: e.target.checked })} /><span><b>Détailler par organisme</b> : retraite, sécurité sociale, maladie et taxes patronales sur salaires chacun sur son compte (sinon un seul compte d&apos;organismes sociaux).</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={reglages.parSalarie} onChange={(e) => setReglages({ ...reglages, parSalarie: e.target.checked })} /><span><b>Compte individuel par salarié</b> : le net à payer et son règlement sont suivis salarié par salarié (compte de tiers créé au besoin), ce qui permet le lettrage.</span></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={reglages.auto} onChange={(e) => setReglages({ ...reglages, auto: e.target.checked })} /><span><b>Comptabiliser automatiquement</b> : écriture de salaires à la validation de la paie, règlement quand un bulletin est marqué réglé, versement à l&apos;enregistrement d&apos;une avance (toujours en brouillon).</span></label>
            <table className="w-full text-sm"><tbody>
              {Object.entries(d.libellesComptes).map(([k, l]) => <tr key={k} className="border-t border-border"><td className="py-1">{l}</td><td className="py-1"><input className={`${champ} w-36 font-mono`} value={reglages.comptes[k] ?? ""} onChange={(e) => setReglages({ ...reglages, comptes: { ...reglages.comptes, [k]: e.target.value.replace(/\D/g, "") } })} /></td><td className="text-xs text-muted-foreground">défaut {d.defauts[k]}</td></tr>)}
              {Object.entries({ salaires: "Salaires bruts", chargesSociales: "Charges sociales patronales", personnel: "Personnel, rémunérations dues", organismesSociaux: "Organismes sociaux (mode non détaillé)", impotsSalaires: "Impôts retenus sur salaires", banque: "Banque", caisse: "Caisse" }).map(([k, l]) => <tr key={k} className="border-t border-border text-muted-foreground"><td className="py-1">{l}</td><td className="py-1 font-mono">{d.comptes[k]}</td><td className="text-xs">paramètres comptables du dossier</td></tr>)}
            </tbody></table>
            <p className="text-xs text-muted-foreground">Comptes par défaut SYSCOHADA validés provisoirement, à confirmer pour chaque dossier. Les comptes généraux se modifient dans les paramètres de la comptabilité du dossier.</p>
            <button className={bouton} onClick={() => void action({ action: "parametres", ...reglages }, "Réglages enregistrés.")}>Enregistrer les réglages</button>
          </div>
        </details>

        <section className="space-y-2">
          <h2 className="font-bold">Périodes de paie</h2>
          {!d.periodes.length && <p className="text-sm text-muted-foreground">Aucune paie validée dans ce dossier.</p>}
          {d.periodes.map((p) => (
            <div key={p.id} className="rounded-2xl border border-border bg-card">
              <button className="flex w-full flex-wrap items-center gap-3 p-4 text-left" onClick={() => setOuvert(ouvert === p.id ? null : p.id)}>
                <span className="min-w-36 font-semibold">{p.periodName}</span>
                <span className="text-xs text-muted-foreground">{p.bulletins} bulletins · brut {fmt(p.totaux.brut)} · net {fmt(p.totaux.net)}</span>
                <span className="ml-auto flex flex-wrap items-center gap-2 text-xs">Salaires <Etat e={p.salaires} vide="à passer" /> Règlements {p.paiementGlobal ? <Etat e={p.paiementGlobal} vide="" /> : <span className={`rounded-full px-2 py-0.5 font-semibold ${p.reglements.aComptabiliser ? "bg-amber-100 text-amber-800" : "bg-muted"}`}>{p.reglements.regles}/{p.bulletins} réglés{p.reglements.aComptabiliser ? `, ${p.reglements.aComptabiliser} à passer` : ""}</span>} Reversements <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">{p.reversements.filter((x) => x.ecriture).length}/{p.reversements.length}</span></span>
              </button>
              {ouvert === p.id && (
                <div className="space-y-4 border-t border-border p-4">
                  <div>
                    <p className="mb-2 text-sm font-bold">1. Écriture des salaires</p>
                    {p.salaires ? <p className="text-sm">Passée le {new Date(p.salaires.date).toLocaleDateString("fr-FR")} <Etat e={p.salaires} vide="" /> — <Link className="text-primary" href={`/comptabilite/journal?clientId=${clientId}`}>voir dans le journal</Link></p> : (<>
                      <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Compte</th><th>Libellé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th></tr></thead>
                        <tbody>{p.lignes.map((l, i) => <tr key={i} className="border-t border-border"><td className="py-1 font-mono">{l.compte}</td><td>{l.libelle}</td><td className="text-right tabular-nums">{l.debit ? fmt(l.debit) : ""}</td><td className="text-right tabular-nums">{l.credit ? fmt(l.credit) : ""}</td></tr>)}
                          <tr className="border-t-2 border-border font-bold"><td colSpan={2}>Total</td><td className="text-right tabular-nums">{fmt(p.lignes.reduce((s, l) => s + l.debit, 0))}</td><td className="text-right tabular-nums">{fmt(p.lignes.reduce((s, l) => s + l.credit, 0))}</td></tr></tbody></table>
                      {reglages.parSalarie && <p className="mt-1 text-xs text-muted-foreground">Le net sera ventilé par salarié à la génération.</p>}
                      {p.avertissements.map((a) => <p key={a} className="mt-1 text-xs text-amber-700">{a}</p>)}
                      <div className="mt-2 flex items-center gap-2"><input type="date" className={champ} value={dates[p.id] ?? p.dateParDefaut} onChange={(e) => setDates({ ...dates, [p.id]: e.target.value })} /><button className={bouton} onClick={() => void action({ action: "salaires", periodId: p.id, date: dates[p.id] ?? p.dateParDefaut }, "Écriture des salaires passée en brouillon.")}>Passer l&apos;écriture</button></div>
                    </>)}
                  </div>
                  <div>
                    <p className="mb-1 text-sm font-bold">2. Règlement des salaires</p>
                    {p.paiementGlobal ? <p className="text-sm">Paiement global déjà comptabilisé.</p> : <>
                      <p className="text-sm text-muted-foreground">{p.reglements.regles} bulletin(s) marqué(s) réglé(s) dans le suivi des virements, {p.reglements.passes} écriture(s) de règlement déjà passée(s). Une écriture par date et par compte de trésorerie (banque, caisse, Mobile Money selon le mode de paiement du salarié).</p>
                      <div className="mt-2 flex flex-wrap gap-2"><button className={bouton} disabled={!p.reglements.aComptabiliser} onClick={() => void action({ action: "reglements", periodId: p.id }, "Règlements comptabilisés.")}>Comptabiliser les règlements ({p.reglements.aComptabiliser})</button><Link className="rounded-xl border border-border px-4 py-2 text-sm font-bold" href={`/payroll/virements/${p.id}`}>Suivi des virements</Link></div>
                    </>}
                  </div>
                  <div>
                    <p className="mb-1 text-sm font-bold">3. Reversements aux organismes et à l&apos;administration</p>
                    <table className="w-full text-sm"><tbody>{p.reversements.map((x) => {
                      const k = `${p.id}:${x.poste}`, f = revers[k] ?? { montant: String(x.montant), date: new Date().toISOString().slice(0, 10), compte: d.comptes.banque };
                      return (
                        <Fragment key={x.poste}>
                          <tr className="border-t border-border">
                            <td className="py-2">{x.libelle}</td><td className="py-2 text-right tabular-nums">{fmt(x.montant)}</td>
                            <td className="py-2 pl-3">{x.ecriture ? <Etat e={x.ecriture} vide="" /> : <div className="flex flex-wrap gap-2"><input type="number" className={`${champ} w-32`} value={f.montant} onChange={(e) => setRevers({ ...revers, [k]: { ...f, montant: e.target.value } })} /><input type="date" className={champ} value={f.date} onChange={(e) => setRevers({ ...revers, [k]: { ...f, date: e.target.value } })} /><input className={`${champ} w-28 font-mono`} value={f.compte} onChange={(e) => setRevers({ ...revers, [k]: { ...f, compte: e.target.value.replace(/\D/g, "") } })} title="Compte de trésorerie" /><button className="rounded-xl border border-border px-3 py-2 text-xs font-bold" disabled={!Number(f.montant)} onClick={() => void action({ action: "reversement", periodId: p.id, poste: x.poste, libelle: `Reversement ${x.libelle}`, montant: Number(f.montant), date: f.date, compte: f.compte }, "Reversement comptabilisé.")}>Comptabiliser le paiement</button></div>}</td>
                          </tr>
                        </Fragment>
                      );
                    })}</tbody></table>
                    <p className="mt-1 text-xs text-muted-foreground">Montant proposé : part salariale et patronale de la période. Ajustez-le au montant réellement payé (déclaration trimestrielle, pénalités…).</p>
                    <Link className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-primary" href={`/payroll/declarations/${p.id}`}><FileText className="h-3.5 w-3.5" />Bordereaux de déclaration</Link>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 font-bold">Versements d&apos;acomptes, d&apos;avances et de prêts</h2>
          {!d.avances.length ? <p className="text-sm text-muted-foreground">Aucun.</p> : <table className="w-full text-sm"><tbody>{d.avances.map((a) => (
            <tr key={a.id} className="border-t border-border"><td className="py-2 font-semibold">{a.nom}</td><td>{a.libelle}</td><td>{new Date(a.dateOctroi).toLocaleDateString("fr-FR")}{a.modeVersement ? ` · ${a.modeVersement}` : ""}</td><td className="text-right tabular-nums">{fmt(a.montant)}</td>
              <td className="pl-3">{a.ecritureId ? <span className="text-xs font-semibold text-emerald-700">comptabilisé</span> : <button className="rounded-xl border border-border px-3 py-1.5 text-xs font-bold" onClick={() => void action({ action: "avance", avanceId: a.id, date: a.dateOctroi.slice(0, 10) }, "Versement comptabilisé.")}>Comptabiliser le versement</button>}</td></tr>
          ))}</tbody></table>}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 font-bold">Concordance paie / comptabilité {exercice}</h2>
          {!rappro ? <p className="text-sm text-muted-foreground">Indisponible pour ce dossier (offre ou exercice non ouvert).</p> : !rappro.mois.length ? <p className="text-sm text-muted-foreground">Aucun mois de paie dans l&apos;exercice.</p> : (
            <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Mois</th>{rappro.mois[0].points.map((x) => <th key={x.libelle} className="py-1 text-right">{x.libelle}</th>)}</tr></thead>
              <tbody>{rappro.mois.map((m) => <tr key={m.mois} className="border-t border-border"><td className="py-1 font-semibold">{m.periode} {m.concordant ? <span className="text-xs text-emerald-700">✓</span> : null}</td>{m.points.map((x) => <td key={x.libelle} className={`py-1 text-right tabular-nums ${Math.abs(x.ecart) >= 1 ? "text-red-700" : ""}`} title={`Paie ${fmt(x.paie)} · compta ${fmt(x.compta)}`}>{Math.abs(x.ecart) >= 1 ? `écart ${fmt(x.ecart)}` : "ok"}</td>)}</tr>)}</tbody>
            </table>
          )}
          <p className="mt-1 text-xs text-muted-foreground">Compare chaque mois les bulletins aux écritures validées des comptes de personnel, d&apos;organismes et d&apos;impôts.</p>
        </section>
      </>)}
    </main>
  );
}
