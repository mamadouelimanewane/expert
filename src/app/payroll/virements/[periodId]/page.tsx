"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, Printer } from "lucide-react";
import { montantEnLettres } from "@/lib/payroll/virements";

type Ligne = { payslipId: string; employeeId: string; nom: string; mode: string | null; modeLibelle: string; banque: string; rib: string; mobile: string; montant: number; controle: { ok: boolean; format: string | null; message?: string }; paiementStatut: string; paiementLe: string | null; paiementRef: string | null; paiementMotif: string | null };
type Compte = { banque?: string; agence?: string; titulaire?: string; rib?: string; signataire?: string };
type Donnees = { periode: { id: string; periodName: string; mois: string | null; status: string }; client: { id: string; nom: string; country: string; address: string | null; city: string | null; paieCompteDebit: Compte | null }; lignes: Ligne[]; groupes: Record<string, { libelle: string; nombre: number; total: number }>; total: number; propositions?: Record<string, { mouvement: { id: string; source: string; date: string; libelle: string; montant: number }; score: number } | null>; mouvementsAnalyses?: number };

const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const champ = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const STATUTS: Record<string, [string, string]> = { A_PAYER: ["À payer", "bg-amber-100 text-amber-800"], PAYE: ["Réglé", "bg-emerald-100 text-emerald-800"], REJETE: ["Rejeté", "bg-red-100 text-red-800"] };
const OPERATEURS = [["WAVE", "Wave"], ["ORANGE_MONEY", "Orange Money"], ["FREE_MONEY", "Free Money"]] as const;

export default function VirementsPage() {
  const { periodId } = useParams<{ periodId: string }>();
  const [d, setD] = useState<Donnees | null>(null);
  const [onglet, setOnglet] = useState<"lettre" | "fichiers" | "suivi">("lettre");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [compte, setCompte] = useState<Compte>({});
  const [banqueLettre, setBanqueLettre] = useState("");
  const [dateLettre, setDateLettre] = useState(new Date().toISOString().slice(0, 10));
  const [mm, setMm] = useState({ sep: ";", tel: "INTERNATIONAL", entete: true, cols: ["telephone", "montant", "nom", "reference"] });
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [reglement, setReglement] = useState({ date: new Date().toISOString().slice(0, 10), reference: "", motif: "" });

  const charger = useCallback(async () => {
    const r = await fetch(`/api/payroll/periodes/${periodId}/paiements`);
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg({ t: x.error ?? "Chargement impossible.", ok: false }); return; }
    setD(x); setCompte(x.client.paieCompteDebit ?? {});
  }, [periodId]);
  useEffect(() => { void charger(); }, [charger]);

  const virements = useMemo(() => (d?.lignes ?? []).filter((l) => l.mode === "VIREMENT" && l.montant > 0 && (!banqueLettre || l.banque === banqueLettre)), [d, banqueLettre]);
  if (!d) return <div className="p-8 text-sm">{msg?.t ?? "Chargement…"}</div>;
  const banques = [...new Set(d.lignes.filter((l) => l.mode === "VIREMENT").map((l) => l.banque).filter(Boolean))];
  const anomalies = d.lignes.filter((l) => l.montant > 0 && !l.controle.ok);
  const totalLettre = virements.reduce((s, l) => s + l.montant, 0);
  const enregistrerCompte = async () => {
    const r = await fetch("/api/payroll/compte-debit", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: d.client.id, banque: compte.banque ?? "", agence: compte.agence ?? "", titulaire: compte.titulaire ?? "", rib: compte.rib ?? "", signataire: compte.signataire ?? "" }) });
    setMsg(r.ok ? { t: "Compte à débiter enregistré pour ce dossier.", ok: true } : { t: "Enregistrement impossible.", ok: false });
  };
  const marquer = async (ids: string[], statut: string, ref?: string, date?: string) => {
    const r = await fetch(`/api/payroll/periodes/${periodId}/paiements`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payslipIds: ids, statut, date: date ?? reglement.date, reference: ref ?? (reglement.reference || undefined), motif: reglement.motif || undefined }) });
    const x = await r.json().catch(() => ({}));
    setMsg(r.ok ? { t: `${x.misAJour} bulletin(s) mis à jour${x.periodePayee ? " : toute la paie est réglée." : "."}`, ok: true } : { t: x.error ?? "Action impossible.", ok: false });
    setChoix(new Set()); void charger();
  };
  const lienMobile = (op: string) => `/api/payroll/periodes/${periodId}/virements?format=csv-mobile&operateur=${op}&sep=${mm.sep === "\t" ? "tab" : encodeURIComponent(mm.sep)}&tel=${mm.tel}&entete=${mm.entete ? 1 : 0}&cols=${mm.cols.join(",")}`;
  const parMode = (m: string) => d.lignes.filter((l) => l.mode === m && l.montant > 0 && l.paiementStatut !== "PAYE");

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6 print:p-0">
      <style>{`@page { size: A4; margin: 15mm; } @media print { .no-print { display: none !important; } }`}</style>
      <header className="no-print space-y-1">
        <Link href={`/payroll/bulletins/${periodId}`} className="text-sm text-primary">← Bulletins de {d.periode.periodName}</Link>
        <h1 className="page-title">Virements des salaires — {d.periode.periodName}</h1>
        <p className="page-subtitle">{d.client.nom} · {d.lignes.length} bulletins · {fmt(d.total)} F à verser. L&apos;application prépare les ordres et les fichiers ; l&apos;exécution se fait à la banque ou chez l&apos;opérateur.</p>
      </header>
      {msg && <p className={`no-print rounded-lg p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{msg.t}</p>}

      <div className="no-print grid gap-3 md:grid-cols-4">{Object.entries(d.groupes).map(([k, g]) => <div key={k} className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{g.libelle}</p><p className="text-xl font-bold tabular-nums">{fmt(g.total)} F</p><p className="text-xs text-muted-foreground">{g.nombre} salarié(s)</p></div>)}</div>
      {anomalies.length > 0 && (
        <section className="no-print rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="mb-1 flex items-center gap-2 text-sm font-bold text-amber-900"><AlertTriangle className="h-4 w-4" />Coordonnées à corriger avant d&apos;émettre ({anomalies.length})</p>
          {anomalies.map((l) => <p key={l.payslipId} className="text-sm"><b>{l.nom}</b> ({l.modeLibelle}) : {l.controle.message}</p>)}
          <p className="mt-1 text-xs text-amber-800">Corrigez-les dans la fiche salarié du module Paie.</p>
        </section>
      )}

      <div className="no-print flex gap-2">{([["lettre", "Ordre de virement"], ["fichiers", "Fichiers banque et Mobile Money"], ["suivi", "Suivi des règlements"]] as const).map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={`rounded-full px-3 py-1 text-sm font-semibold ${onglet === k ? "bg-primary text-white" : "bg-muted"}`}>{l}</button>)}</div>

      {onglet === "lettre" && (<>
        <section className="no-print space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Compte de l&apos;employeur à débiter</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {([["banque", "Banque"], ["agence", "Agence"], ["titulaire", "Titulaire du compte"], ["rib", "RIB / IBAN"], ["signataire", "Signataire (nom et qualité)"]] as const).map(([k, l]) => <label key={k} className="text-xs font-semibold text-muted-foreground">{l}<input className={`${champ} mt-1`} value={compte[k] ?? ""} onChange={(e) => setCompte({ ...compte, [k]: e.target.value })} /></label>)}
            <label className="text-xs font-semibold text-muted-foreground">Date de l&apos;ordre<input type="date" className={`${champ} mt-1`} value={dateLettre} onChange={(e) => setDateLettre(e.target.value)} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Bénéficiaires<select className={`${champ} mt-1`} value={banqueLettre} onChange={(e) => setBanqueLettre(e.target.value)}><option value="">Toutes les banques</option>{banques.map((b) => <option key={b} value={b}>Seulement {b}</option>)}</select></label>
          </div>
          <div className="flex gap-2"><button className="rounded-xl border border-border px-4 py-2 text-sm font-bold" onClick={() => void enregistrerCompte()}>Enregistrer le compte</button><button className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimer l&apos;ordre</button></div>
        </section>
        <article className="mx-auto max-w-[180mm] bg-white p-8 text-[12px] leading-relaxed text-slate-900 shadow print:shadow-none">
          <div className="flex justify-between"><div><p className="font-bold">{d.client.nom}</p>{d.client.address && <p>{d.client.address}{d.client.city ? `, ${d.client.city}` : ""}</p>}</div><div className="text-right"><p>{d.client.city ? `${d.client.city}, le ` : "Le "}{new Date(`${dateLettre}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })}</p></div></div>
          <div className="mt-6 ml-auto w-1/2"><p>À l&apos;attention de</p><p className="font-bold">{compte.banque || "[Banque]"}</p>{compte.agence && <p>Agence {compte.agence}</p>}</div>
          <p className="mt-6"><b>Objet :</b> ordre de virement des salaires de {d.periode.periodName}</p>
          <p className="mt-4">Madame, Monsieur,</p>
          <p className="mt-2">Nous vous prions de bien vouloir débiter notre compte n° <b>{compte.rib || "[RIB / IBAN]"}</b>{compte.titulaire ? <> ouvert au nom de <b>{compte.titulaire}</b></> : null} dans vos livres de la somme de <b>{fmt(totalLettre)} F CFA</b> ({montantEnLettres(totalLettre)}), et de virer aux bénéficiaires ci-dessous les montants indiqués, au titre des salaires de {d.periode.periodName}.</p>
          <table className="mt-4 w-full border-collapse text-[11px]">
            <thead><tr className="bg-slate-100">{["N°", "Bénéficiaire", "Banque", "RIB / IBAN", "Montant"].map((h) => <th key={h} className="border border-slate-400 px-2 py-1 text-left last:text-right">{h}</th>)}</tr></thead>
            <tbody>
              {virements.map((l, i) => <tr key={l.payslipId}><td className="border border-slate-400 px-2 py-1">{i + 1}</td><td className="border border-slate-400 px-2 py-1">{l.nom}</td><td className="border border-slate-400 px-2 py-1">{l.banque}</td><td className="border border-slate-400 px-2 py-1 font-mono">{l.rib}</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(l.montant)}</td></tr>)}
              <tr className="font-bold"><td colSpan={4} className="border border-slate-400 px-2 py-1 text-right">Total ({virements.length} virement{virements.length > 1 ? "s" : ""})</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(totalLettre)}</td></tr>
            </tbody>
          </table>
          <p className="mt-4">Nous vous en remercions et vous prions d&apos;agréer, Madame, Monsieur, l&apos;expression de nos salutations distinguées.</p>
          <div className="mt-8 ml-auto w-1/2 text-center"><p>{compte.signataire || "Le représentant légal"}</p><p className="text-[10px] text-slate-500">(signature et cachet)</p><div className="h-20" /></div>
        </article>
      </>)}

      {onglet === "fichiers" && (
        <div className="no-print space-y-4">
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-bold">Virements bancaires</h2>
            <p className="text-sm text-muted-foreground">Fichier des virements restant à régler, pour la banque ou pour une saisie sur la banque en ligne. Un fichier par banque si vos salariés sont dans plusieurs banques.</p>
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-bold" href={`/api/payroll/periodes/${periodId}/virements?format=xlsx`}><Download className="h-4 w-4" />Excel — toutes banques</a>
              <a className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-bold" href={`/api/payroll/periodes/${periodId}/virements?format=csv-banque`}><Download className="h-4 w-4" />CSV — toutes banques</a>
              {banques.map((b) => <a key={b} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm" href={`/api/payroll/periodes/${periodId}/virements?format=xlsx&banque=${encodeURIComponent(b)}`}><Download className="h-4 w-4" />{b}</a>)}
            </div>
          </section>
          <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="font-bold">Paiement de masse Mobile Money</h2>
            <p className="text-sm text-muted-foreground">Réglez les colonnes et le format des numéros pour suivre le modèle de fichier demandé par votre opérateur (espace entreprise).</p>
            <div className="flex flex-wrap items-end gap-4 text-sm">
              <label className="text-xs font-semibold text-muted-foreground">Séparateur<select className={`${champ} mt-1 w-36`} value={mm.sep} onChange={(e) => setMm({ ...mm, sep: e.target.value })}><option value=";">Point-virgule</option><option value=",">Virgule</option><option value={"\t"}>Tabulation</option></select></label>
              <label className="text-xs font-semibold text-muted-foreground">Numéros<select className={`${champ} mt-1 w-56`} value={mm.tel} onChange={(e) => setMm({ ...mm, tel: e.target.value })}><option value="INTERNATIONAL">International (+221…)</option><option value="SANS_PLUS">Indicatif sans « + » (221…)</option><option value="NATIONAL">National (77…)</option></select></label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={mm.entete} onChange={(e) => setMm({ ...mm, entete: e.target.checked })} />Ligne d&apos;en-tête</label>
              <div><p className="text-xs font-semibold text-muted-foreground">Colonnes (dans l&apos;ordre)</p><div className="mt-1 flex gap-3">{(["telephone", "montant", "nom", "reference"] as const).map((c) => <label key={c} className="inline-flex items-center gap-1"><input type="checkbox" checked={mm.cols.includes(c)} onChange={(e) => setMm({ ...mm, cols: e.target.checked ? [...mm.cols, c] : mm.cols.filter((x) => x !== c) })} />{{ telephone: "Numéro", montant: "Montant", nom: "Nom", reference: "Référence" }[c]}</label>)}</div></div>
            </div>
            <div className="flex flex-wrap gap-2">{OPERATEURS.map(([k, l]) => { const n = parMode(k); return n.length ? <a key={k} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white" href={lienMobile(k)}><Download className="h-4 w-4" />{l} — {n.length} salarié(s), {fmt(n.reduce((s, x) => s + x.montant, 0))} F</a> : null; })}{!OPERATEURS.some(([k]) => parMode(k).length) && <p className="text-sm text-muted-foreground">Aucun salarié payé par Mobile Money restant à régler.</p>}</div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-1 font-bold">Espèces et chèques</h2>{["ESPECES", "CHEQUE"].map((m) => parMode(m)).flat().length ? <ul className="text-sm">{["ESPECES", "CHEQUE"].flatMap((m) => parMode(m)).map((l) => <li key={l.payslipId}>{l.nom} — {l.modeLibelle} — {fmt(l.montant)} F</li>)}</ul> : <p className="text-sm text-muted-foreground">Aucun.</p>}</section>
        </div>
      )}

      {onglet === "suivi" && (
        <div className="no-print space-y-3">
          <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
            <label className="text-xs font-semibold text-muted-foreground">Date de règlement<input type="date" className={`${champ} mt-1 w-44`} value={reglement.date} onChange={(e) => setReglement({ ...reglement, date: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Référence (remise, lot…)<input className={`${champ} mt-1 w-56`} value={reglement.reference} onChange={(e) => setReglement({ ...reglement, reference: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Motif de rejet<input className={`${champ} mt-1 w-56`} value={reglement.motif} onChange={(e) => setReglement({ ...reglement, motif: e.target.value })} placeholder="ex. RIB erroné" /></label>
            <button disabled={!choix.size} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={() => void marquer([...choix], "PAYE")}>Marquer réglé(s) ({choix.size})</button>
            <button disabled={!choix.size || !reglement.motif} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-50" onClick={() => void marquer([...choix], "REJETE")}>Rejeté(s)</button>
            <button disabled={!choix.size} className="rounded-xl border border-border px-4 py-2 text-sm font-bold disabled:opacity-50" onClick={() => void marquer([...choix], "A_PAYER")}>Remettre à payer</button>
          </section>
          <p className="text-xs text-muted-foreground">Propositions tirées des relevés bancaires et Mobile Money importés dans ce dossier ({d.mouvementsAnalyses ?? 0} sorties analysées autour du mois de paie) : même montant, nom du salarié dans le libellé en priorité. À confirmer une par une.</p>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3"><input type="checkbox" checked={choix.size > 0 && choix.size === d.lignes.filter((l) => l.montant > 0).length} onChange={(e) => setChoix(e.target.checked ? new Set(d.lignes.filter((l) => l.montant > 0).map((l) => l.payslipId)) : new Set())} /></th><th className="p-3">Salarié</th><th className="p-3">Mode</th><th className="p-3 text-right">Montant</th><th className="p-3">Statut</th><th className="p-3">Mouvement proposé</th></tr></thead>
            <tbody>{d.lignes.map((l) => { const p = d.propositions?.[l.payslipId]; const [lib, cls] = STATUTS[l.paiementStatut] ?? [l.paiementStatut, ""]; return (
              <tr key={l.payslipId} className="border-t border-border align-top">
                <td className="p-3"><input type="checkbox" disabled={l.montant <= 0} checked={choix.has(l.payslipId)} onChange={(e) => { const s = new Set(choix); if (e.target.checked) s.add(l.payslipId); else s.delete(l.payslipId); setChoix(s); }} /></td>
                <td className="p-3 font-semibold">{l.nom}</td><td className="p-3">{l.modeLibelle}</td><td className="p-3 text-right tabular-nums">{fmt(l.montant)}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{lib}</span>{l.paiementLe && <span className="block text-xs text-muted-foreground">le {new Date(l.paiementLe).toLocaleDateString("fr-FR")}{l.paiementRef ? ` · ${l.paiementRef}` : ""}</span>}{l.paiementMotif && <span className="block text-xs text-red-700">{l.paiementMotif}</span>}</td>
                <td className="p-3 text-xs">{l.paiementStatut !== "PAYE" && p ? <><p>{new Date(p.mouvement.date).toLocaleDateString("fr-FR")} · {p.mouvement.source === "BANQUE" ? "banque" : "Mobile Money"} · {fmt(Math.abs(p.mouvement.montant))} F</p><p className="text-muted-foreground">{p.mouvement.libelle}</p><button className="mt-1 inline-flex items-center gap-1 font-bold text-emerald-700" onClick={() => void marquer([l.payslipId], "PAYE", p.mouvement.libelle.slice(0, 100), new Date(p.mouvement.date).toISOString().slice(0, 10))}><CheckCircle2 className="h-3.5 w-3.5" />Confirmer</button></> : l.paiementStatut !== "PAYE" ? <span className="text-muted-foreground">—</span> : null}</td>
              </tr>
            ); })}</tbody>
          </table></div>
        </div>
      )}
    </div>
  );
}
