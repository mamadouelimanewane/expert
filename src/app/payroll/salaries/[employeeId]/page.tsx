"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Printer } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";

type Bulletin = { id: string; periodId: string; grossSalary: number; netSalary: number; netAPayer: number | null; taxes: number; employeeSocials: number; bonuses: number; paiementStatut: string; paiementLe: string | null; period: { periodName: string; mois: string | null } };
type D = {
  employe: { id: string; firstName: string; lastName: string; position: string | null; baseSalary: number; typeContrat: string | null; dateEmbauche: string | null; dateSortie: string | null; sexe: string | null; clientId: string; client: { companyName: string | null; firstName: string | null; lastName: string | null; address: string | null; city: string | null; country: string; ninea: string | null; rccm: string | null; ifu: string | null } };
  bulletins: Bulletin[];
  avances: { id: string; libelle: string; montant: number; statut: string; solde: { restant: number } }[];
  retenues: { id: string; libelle: string; statut: string; cumulRetenu: number }[];
};
const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const dateLongue = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

export default function SalariePage() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const [d, setD] = useState<D | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [doc, setDoc] = useState<"historique" | "salaire" | "travail">("historique");
  const [nbMois, setNbMois] = useState(3);
  const [sig, setSig] = useState({ nom: "", qualite: "Le Gérant", lieu: "", libre: true });
  useEffect(() => {
    fetch(`/api/payroll/employes/${employeeId}/historique`).then(async (r) => { const x = await r.json(); if (!r.ok) throw new Error(x.error); setD(x); setSig((s) => ({ ...s, lieu: x.employe.client.city ?? "" })); }).catch((e: Error) => setErreur(e.message || "Chargement impossible."));
  }, [employeeId]);
  const derniers = useMemo(() => (d?.bulletins ?? []).filter((b) => b.period.mois).slice(0, nbMois), [d, nbMois]);
  if (erreur) return <p className="p-8 text-sm text-red-700">{erreur}</p>;
  if (!d) return <LoadingState />;
  const e = d.employe, c = e.client;
  const employeur = c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim();
  const ident = c.ninea ? `NINEA ${c.ninea}` : c.ifu ? `IFU ${c.ifu}` : c.rccm ? `RCCM ${c.rccm}` : "";
  const civ = e.sexe === "F" ? "Madame" : "Monsieur";
  const ee = e.sexe === "F" ? "e" : "";
  const enActivite = !e.dateSortie || new Date(e.dateSortie) > new Date();
  const entete = (titre: string) => (<>
    <div className="flex justify-between"><div><p className="font-bold">{employeur}</p>{c.address && <p>{c.address}{c.city ? `, ${c.city}` : ""}</p>}{ident && <p>{ident}</p>}</div></div>
    <h1 className="mt-10 text-center text-lg font-black uppercase tracking-widest">{titre}</h1>
  </>);
  const signature = (<div className="mt-12 flex justify-between"><p>Fait à {sig.lieu || "……"}, le {dateLongue(new Date())}</p><div className="text-center"><p>{sig.nom || "……"}</p><p>{sig.qualite}</p><p className="text-[10px] text-slate-500">(signature et cachet)</p><div className="h-16" /></div></div>);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-6 print:p-0">
      <style>{`@page { size: A4; margin: 18mm; } @media print { .no-print { display: none !important; } }`}</style>
      <header className="no-print">
        <Link href={`/payroll?clientId=${e.clientId}`} className="text-sm text-primary">← Paie du dossier</Link>
        <h1 className="page-title">{e.firstName} {e.lastName}</h1>
        <p className="page-subtitle">{[e.position, e.typeContrat, e.dateEmbauche ? `entré${ee} le ${dateLongue(e.dateEmbauche)}` : null, e.dateSortie ? `sorti${ee} le ${dateLongue(e.dateSortie)}` : null].filter(Boolean).join(" · ")} — {employeur}</p>
      </header>
      <div className="no-print flex flex-wrap gap-2">{([["historique", "Historique de paie"], ["salaire", "Attestation de salaire"], ["travail", enActivite ? "Attestation d'emploi" : "Certificat de travail"]] as const).map(([k, l]) => <button key={k} onClick={() => setDoc(k)} className={`rounded-full px-3 py-1 text-sm font-semibold ${doc === k ? "bg-primary text-white" : "bg-muted"}`}>{l}</button>)}</div>

      {doc === "historique" && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Période</th><th className="p-3 text-right">Brut</th><th className="p-3 text-right">Primes</th><th className="p-3 text-right">Cotisations</th><th className="p-3 text-right">Impôt</th><th className="p-3 text-right">Net</th><th className="p-3 text-right">Net payé</th><th className="p-3">Règlement</th><th className="p-3" /></tr></thead>
            <tbody>{d.bulletins.map((b) => <tr key={b.id} className="border-t border-border"><td className="p-3 font-semibold">{b.period.periodName}</td><td className="p-3 text-right tabular-nums">{fmt(b.grossSalary)}</td><td className="p-3 text-right tabular-nums">{b.bonuses ? fmt(b.bonuses) : ""}</td><td className="p-3 text-right tabular-nums">{fmt(b.employeeSocials)}</td><td className="p-3 text-right tabular-nums">{fmt(b.taxes)}</td><td className="p-3 text-right tabular-nums">{fmt(b.netSalary)}</td><td className="p-3 text-right font-semibold tabular-nums">{fmt(b.netAPayer ?? b.netSalary)}</td><td className="p-3 text-xs">{b.paiementStatut === "PAYE" ? `réglé${b.paiementLe ? ` le ${new Date(b.paiementLe).toLocaleDateString("fr-FR")}` : ""}` : b.paiementStatut === "REJETE" ? "rejeté" : "à payer"}</td><td className="p-3"><a className="text-xs font-bold text-primary" target="_blank" rel="noreferrer" href={`/payroll/bulletins/${b.periodId}?employeeId=${e.id}`}>Bulletin</a></td></tr>)}</tbody>
          </table>{!d.bulletins.length && <p className="p-4 text-sm text-muted-foreground">Aucun bulletin.</p>}</div>
          {(d.avances.length > 0 || d.retenues.length > 0) && <div className="rounded-2xl border border-border bg-card p-4 text-sm"><p className="mb-1 font-bold">Avances et retenues</p>{d.avances.map((a) => <p key={a.id}>{a.libelle} : {fmt(a.montant)} F, restant {fmt(a.solde.restant)} F ({a.statut.toLowerCase().replace("_", " ")})</p>)}{d.retenues.map((r) => <p key={r.id}>{r.libelle} : {fmt(r.cumulRetenu)} F retenus ({r.statut.toLowerCase()})</p>)}<Link href={`/payroll/avances?clientId=${e.clientId}`} className="mt-1 inline-block text-xs font-bold text-primary">Gérer →</Link></div>}
        </div>
      )}

      {doc !== "historique" && (<>
        <section className="no-print grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-4">
          <label className="text-xs font-semibold text-muted-foreground">Signataire<input className={`${champ} mt-1`} value={sig.nom} onChange={(x) => setSig({ ...sig, nom: x.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Qualité<input className={`${champ} mt-1`} value={sig.qualite} onChange={(x) => setSig({ ...sig, qualite: x.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Lieu<input className={`${champ} mt-1`} value={sig.lieu} onChange={(x) => setSig({ ...sig, lieu: x.target.value })} /></label>
          {doc === "salaire" ? <label className="text-xs font-semibold text-muted-foreground">Mois présentés<select className={`${champ} mt-1`} value={nbMois} onChange={(x) => setNbMois(Number(x.target.value))}>{[1, 3, 6, 12].map((n) => <option key={n} value={n}>{n} dernier{n > 1 ? "s" : ""} mois</option>)}</select></label> : !enActivite ? <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={sig.libre} onChange={(x) => setSig({ ...sig, libre: x.target.checked })} />Mention « libre de tout engagement »</label> : <span />}
          <button className="inline-flex items-center gap-2 justify-self-start rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white md:col-span-4" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimer / PDF</button>
          {doc === "travail" && !e.dateEmbauche && <p className="text-sm text-amber-700 md:col-span-4">Date d&apos;entrée non renseignée dans la fiche du salarié.</p>}
        </section>
        <article className="mx-auto max-w-[175mm] bg-white p-10 text-[13px] leading-relaxed text-slate-900 shadow print:shadow-none">
          {doc === "salaire" ? (<>
            {entete("Attestation de salaire")}
            <p className="mt-8">Je soussigné{sig.nom ? `(e) ${sig.nom}` : "(e)"}, {sig.qualite.toLowerCase()} de {employeur}, atteste que {civ} <b>{e.firstName} {e.lastName}</b>{e.position ? <>, {e.position},</> : null} {enActivite ? "fait partie" : "a fait partie"} du personnel de l&apos;entreprise{e.dateEmbauche ? ` depuis le ${dateLongue(e.dateEmbauche)}` : ""}{e.dateSortie && !enActivite ? ` jusqu'au ${dateLongue(e.dateSortie)}` : ""} et a perçu les rémunérations suivantes :</p>
            <table className="mt-4 w-full border-collapse text-[12px]"><thead><tr className="bg-slate-100">{["Période", "Salaire brut", "Net"].map((h) => <th key={h} className="border border-slate-400 px-2 py-1 text-left [&:not(:first-child)]:text-right">{h}</th>)}</tr></thead>
              <tbody>{derniers.map((b) => <tr key={b.id}><td className="border border-slate-400 px-2 py-1">{b.period.periodName}</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(b.grossSalary)}</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(b.netSalary)}</td></tr>)}
                {derniers.length > 1 && <tr className="font-bold"><td className="border border-slate-400 px-2 py-1">Moyenne mensuelle</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(derniers.reduce((s, b) => s + b.grossSalary, 0) / derniers.length)}</td><td className="border border-slate-400 px-2 py-1 text-right tabular-nums">{fmt(derniers.reduce((s, b) => s + b.netSalary, 0) / derniers.length)}</td></tr>}</tbody>
            </table>
            {!derniers.length && <p className="mt-2 text-amber-700">Aucun bulletin daté pour ce salarié.</p>}
            <p className="mt-4">Montants en francs CFA. Cette attestation est délivrée à l&apos;intéressé{ee} pour servir et valoir ce que de droit.</p>
          </>) : enActivite ? (<>
            {entete("Attestation d'emploi")}
            <p className="mt-8">Je soussigné{sig.nom ? `(e) ${sig.nom}` : "(e)"}, {sig.qualite.toLowerCase()} de {employeur}, atteste que {civ} <b>{e.firstName} {e.lastName}</b> est employé{ee} dans l&apos;entreprise {e.dateEmbauche ? `depuis le ${dateLongue(e.dateEmbauche)}` : ""} en qualité de <b>{e.position || "……"}</b>{e.typeContrat ? `, sous contrat ${e.typeContrat === "CDI" ? "à durée indéterminée" : e.typeContrat === "CDD" ? "à durée déterminée" : e.typeContrat.toLowerCase()}` : ""}.</p>
            <p className="mt-4">Cette attestation est délivrée à l&apos;intéressé{ee} pour servir et valoir ce que de droit.</p>
          </>) : (<>
            {entete("Certificat de travail")}
            <p className="mt-8">Je soussigné{sig.nom ? `(e) ${sig.nom}` : "(e)"}, {sig.qualite.toLowerCase()} de {employeur}, certifie que {civ} <b>{e.firstName} {e.lastName}</b> a été employé{ee} dans l&apos;entreprise du <b>{e.dateEmbauche ? dateLongue(e.dateEmbauche) : "……"}</b> au <b>{dateLongue(e.dateSortie as string)}</b> en qualité de <b>{e.position || "……"}</b>.</p>
            {sig.libre && <p className="mt-4">{civ} {e.lastName} nous quitte libre de tout engagement.</p>}
            <p className="mt-4">Ce certificat est délivré pour servir et valoir ce que de droit.</p>
          </>)}
          {signature}
        </article>
      </>)}
    </div>
  );
}
