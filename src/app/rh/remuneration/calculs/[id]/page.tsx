"use client";

import { Fragment, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, fcfa, Message } from "@/components/rh/ui";
import { INDICATEURS, type Definition, type LigneCalcul } from "@/lib/rh/remuneration";
import { confirmer } from "@/components/ui/Confirmation";

type Resultat = { userId: string; nom: string; indicateurs: Record<string, number>; lignes: LigneCalcul[]; brut: number; total: number; final: number; notes: string[]; prelevements?: number; solde?: number; ajustement?: { montant: number; motif: string } };
type Res = { resultats: Resultat[]; total: number; enveloppe: number | null; cabinet: { encaisse: number; facture: number }; avertissements: string[] };
type Saisies = { resultatDistribuable?: number; enveloppeSaisie?: number; indicateursManuels: Record<string, Record<string, number>>; ajustements: Record<string, { montant: number; motif: string }> };
type Calcul = { id: string; planId: string; libelle: string; debut: string; fin: string; statut: string; total: number; resultats: Res; saisies: Saisies | null; valideLe: string | null };
type Plan = { id: string; nom: string; type: string; definition: Definition };

const STATUTS: Record<string, string> = { BROUILLON: "Brouillon", VALIDE: "Validé", REPORTE_EN_PAIE: "Reporté en paie", ANNULE: "Annulé" };
const libInd = (k: string, def: Definition) => (k in INDICATEURS ? INDICATEURS[k as keyof typeof INDICATEURS].libelle : def.indicateursManuels.find((m) => `MANUEL:${m.cle}` === k)?.libelle ?? k);
const valInd = (k: string, v: number) => (k in INDICATEURS && INDICATEURS[k as keyof typeof INDICATEURS].monetaire ? fcfa(v) : `${Math.round(v * 10) / 10}${k in INDICATEURS && INDICATEURS[k as keyof typeof INDICATEURS].unite === "%" ? " %" : ""}`);

export default function CalculRemunerationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [c, setC] = useState<Calcul | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [s, setS] = useState<Saisies>({ indicateursManuels: {}, ajustements: {} });
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [report, setReport] = useState<{ clientId: string; variables: { employeeId: string; nom: string; bonuses: number }[]; sansFiche: string[] } | null>(null);

  const charger = useCallback(async () => {
    const r = await appel<{ calcul: Calcul; plan: Plan }>(`/api/rh/calculs/${id}`);
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setC(r.data.calcul); setPlan(r.data.plan); setS({ indicateursManuels: {}, ajustements: {}, ...(r.data.calcul.saisies ?? {}) });
  }, [id]);
  useEffect(() => { void charger(); }, [charger]);
  if (!c || !plan) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Calcul de rémunération" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;

  const def = plan.definition;
  const brouillon = c.statut === "BROUILLON";
  const associes = plan.type === "REPARTITION_ASSOCIES";
  const res = c.resultats;
  const action = async (corps: Record<string, unknown>, ok: string) => {
    const r = await appel<{ clientId: string; variables: { employeeId: string; nom: string; bonuses: number }[]; sansFiche: string[] }>(`/api/rh/calculs/${id}`, "PATCH", corps);
    if (!r.ok) { setMsg({ t: r.data.error ?? "Action impossible.", type: "erreur" }); return; }
    setMsg({ t: ok, type: "ok" });
    if (corps.action === "REPORTER_PAIE") setReport(r.data);
    void charger();
  };
  const majManuel = (uid: string, cle: string, v: string) => setS({ ...s, indicateursManuels: { ...s.indicateursManuels, [uid]: { ...(s.indicateursManuels[uid] ?? {}), [cle]: Number(v) || 0 } } });
  const majAjust = (uid: string, patch: Partial<{ montant: number; motif: string }>) => {
    const a = { ...(s.ajustements[uid] ?? { montant: 0, motif: "" }), ...patch };
    const copie = { ...s.ajustements };
    if (!a.montant && !a.motif) delete copie[uid]; else copie[uid] = a;
    setS({ ...s, ajustements: copie });
  };
  const ajustIncomplet = Object.values(s.ajustements).some((a) => a.montant && !a.motif.trim());
  const exporter = () => {
    const cles = Object.keys(res.resultats[0]?.indicateurs ?? {});
    const lignes = [["Bénéficiaire", ...cles.map((k) => libInd(k, def)), "Calculé", "Ajustement", "Motif", "Montant retenu", ...(associes ? ["Prélèvements", "Solde à verser"] : [])]];
    for (const r of res.resultats) lignes.push([r.nom, ...cles.map((k) => String(Math.round((r.indicateurs[k] ?? 0) * 100) / 100)), String(r.total), String(r.ajustement?.montant ?? 0), r.ajustement?.motif ?? "", String(r.final), ...(associes ? [String(r.prelevements ?? 0), String(r.solde ?? 0)] : [])]);
    const csv = "\ufeff" + lignes.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `${c.libelle.replace(/[^\w\- ]+/g, "")}.csv`; a.click();
  };

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6 print:p-0">
      <div className="print:hidden"><EnteteRH titre={c.libelle} sousTitre={`${plan.nom} · du ${dateFr(c.debut)} au ${dateFr(c.fin)} · ${STATUTS[c.statut] ?? c.statut}`} /></div>
      <h1 className="hidden text-xl font-bold print:block">{c.libelle} — {plan.nom} ({dateFr(c.debut)} au {dateFr(c.fin)}) · {STATUTS[c.statut]}</h1>
      <Link href={`/rh/remuneration/${plan.id}`} className="text-sm text-primary print:hidden">← Régime « {plan.nom} »</Link>
      {msg && <Message texte={msg.t} type={msg.type} />}
      {res.avertissements.map((a) => <Message key={a} texte={a} />)}

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Total retenu</p><p className="text-2xl font-bold tabular-nums">{fcfa(res.total)}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{associes ? "Résultat distribuable" : "Enveloppe"}</p><p className="text-2xl font-bold tabular-nums">{fcfa(res.enveloppe)}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Honoraires encaissés (HT, période)</p><p className="text-lg font-bold tabular-nums">{fcfa(res.cabinet.encaisse)}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Honoraires facturés (HT, période)</p><p className="text-lg font-bold tabular-nums">{fcfa(res.cabinet.facture)}</p></div>
      </div>

      {brouillon && (associes || def.enveloppe.mode === "SAISIE" || def.indicateursManuels.length > 0) && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 print:hidden">
          <h2 className="font-bold">Saisies du calcul</h2>
          {associes && <label className="block text-xs font-semibold text-muted-foreground">Résultat distribuable arrêté par les associés<input type="number" className={`${champ} mt-1 w-56`} value={s.resultatDistribuable ?? ""} onChange={(e) => setS({ ...s, resultatDistribuable: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>}
          {!associes && def.enveloppe.mode === "SAISIE" && <label className="block text-xs font-semibold text-muted-foreground">Enveloppe de la période<input type="number" className={`${champ} mt-1 w-56`} value={s.enveloppeSaisie ?? ""} onChange={(e) => setS({ ...s, enveloppeSaisie: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>}
          {def.indicateursManuels.length > 0 && (
            <table className="text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="pr-3">Bénéficiaire</th>{def.indicateursManuels.map((m) => <th key={m.cle} className="pr-3">{m.libelle}</th>)}</tr></thead>
              <tbody>{res.resultats.map((r) => <tr key={r.userId}><td className="py-1 pr-3">{r.nom}</td>{def.indicateursManuels.map((m) => <td key={m.cle} className="py-1 pr-3"><input type="number" step="0.1" className={`${champ} w-28`} value={s.indicateursManuels[r.userId]?.[m.cle] ?? ""} onChange={(e) => majManuel(r.userId, m.cle, e.target.value)} /></td>)}</tr>)}</tbody>
            </table>
          )}
        </section>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Bénéficiaire</th><th className="p-3 text-right">Calculé</th><th className="p-3">Ajustement (montant et motif)</th><th className="p-3 text-right">Retenu</th>{associes && <><th className="p-3 text-right">Prélèvements</th><th className="p-3 text-right">Solde à verser</th></>}<th className="p-3 print:hidden" /></tr></thead>
        <tbody>{res.resultats.map((r) => (
          <Fragment key={r.userId}>
            <tr className="border-t border-border align-top">
              <td className="p-3 font-semibold">{r.nom}{r.notes.map((n) => <span key={n} className="block text-xs font-normal text-muted-foreground">{n}</span>)}</td>
              <td className="p-3 text-right tabular-nums">{fcfa(r.total)}</td>
              <td className="p-3">{brouillon ? <div className="flex gap-2 print:hidden"><input type="number" className={`${champ} w-32`} value={s.ajustements[r.userId]?.montant ?? ""} onChange={(e) => majAjust(r.userId, { montant: Number(e.target.value) || 0 })} /><input className={`${champ} w-56`} placeholder="Motif (obligatoire)" value={s.ajustements[r.userId]?.motif ?? ""} onChange={(e) => majAjust(r.userId, { motif: e.target.value })} /></div> : r.ajustement ? <span>{fcfa(r.ajustement.montant)} · {r.ajustement.motif}</span> : "—"}</td>
              <td className="p-3 text-right font-bold tabular-nums">{fcfa(r.final)}</td>
              {associes && <><td className="p-3 text-right tabular-nums">{fcfa(r.prelevements)}</td><td className={`p-3 text-right font-semibold tabular-nums ${(r.solde ?? 0) < 0 ? "text-red-700" : ""}`}>{fcfa(r.solde)}</td></>}
              <td className="p-3 print:hidden"><button className="text-xs font-bold text-primary" onClick={() => setOuvert(ouvert === r.userId ? null : r.userId)}>{ouvert === r.userId ? "Masquer" : "Détail"}</button></td>
            </tr>
            {(ouvert === r.userId) && (
              <tr className="bg-muted/30"><td colSpan={associes ? 7 : 5} className="p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div><p className="mb-1 text-xs font-bold text-muted-foreground">Détail du calcul</p><table className="w-full text-xs"><tbody>{r.lignes.map((l, i) => <tr key={i} className="border-t border-border"><td className="py-1 pr-2 font-semibold">{l.libelle}</td><td className="py-1 pr-2 text-muted-foreground">{l.detail}</td><td className="py-1 text-right tabular-nums">{fcfa(l.montant)}</td></tr>)}</tbody></table></div>
                  <div><p className="mb-1 text-xs font-bold text-muted-foreground">Indicateurs de la période</p><table className="w-full text-xs"><tbody>{Object.entries(r.indicateurs).map(([k, v]) => <tr key={k} className="border-t border-border"><td className="py-1 pr-2">{libInd(k, def)}</td><td className="py-1 text-right tabular-nums">{valInd(k, v)}</td></tr>)}</tbody></table></div>
                </div>
              </td></tr>
            )}
          </Fragment>
        ))}</tbody>
      </table></div>

      <div className="flex flex-wrap gap-2 print:hidden">
        {brouillon && <button className={bouton} disabled={ajustIncomplet} onClick={() => void action({ action: "RECALCULER", saisies: s }, "Calcul mis à jour avec les données les plus récentes.")}>Recalculer avec les saisies</button>}
        {brouillon && <button className={bouton} onClick={async () => { if ((await confirmer("Valider ce calcul ? Il ne pourra plus être modifié."))) void action({ action: "VALIDER" }, "Calcul validé."); }}>Valider</button>}
        {["VALIDE", "REPORTE_EN_PAIE"].includes(c.statut) && !associes && <button className={bouton} onClick={() => void action({ action: "REPORTER_PAIE" }, "Primes prêtes à reporter dans la paie du dossier interne.")}>{c.statut === "VALIDE" ? "Reporter dans la paie" : "Revoir le report en paie"}</button>}
        {["BROUILLON", "VALIDE"].includes(c.statut) && <button className={boutonSec} onClick={async () => { if ((await confirmer("Annuler ce calcul ?"))) void action({ action: "ANNULER" }, "Calcul annulé."); }}>Annuler le calcul</button>}
        <button className={boutonSec} onClick={exporter}>Exporter (CSV)</button>
        <button className={boutonSec} onClick={() => window.print()}>Imprimer</button>
      </div>
      {ajustIncomplet && <p className="text-xs text-amber-700">Chaque ajustement doit avoir un motif.</p>}

      {report && (
        <section className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 print:hidden">
          <p className="font-semibold">Primes à intégrer dans la paie</p>
          <ul className="text-sm">{report.variables.map((v) => <li key={v.employeeId}>{v.nom} : <b>{fcfa(v.bonuses)}</b></li>)}</ul>
          {report.sansFiche.length > 0 && <p className="text-sm text-amber-800">Sans fiche salarié dans le dossier interne (à rattacher dans l&apos;onglet Personnel) : {report.sansFiche.join(", ")}.</p>}
          <Link className={bouton} href={`/payroll?clientId=${report.clientId}&primes=${encodeURIComponent(JSON.stringify(Object.fromEntries(report.variables.map((v) => [v.employeeId, v.bonuses]))))}`}>Ouvrir la paie avec ces primes</Link>
        </section>
      )}
    </main>
  );
}
