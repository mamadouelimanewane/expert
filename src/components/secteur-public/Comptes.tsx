"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, Printer } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, f, json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Dep = { code: string; libelle: string; previsions: number; engagements: number; mandats: number; resteAMandater: number; creditsNonEngages: number; taux: number };
type Rec = { code: string; libelle: string; previsions: number; titres: number; ecart: number; taux: number };
type G = { code: string; libelle: string; prisEnCharge: number; regle: number; reste: number };
type D = {
  tresorerieDebut: number; arreteLe: string | null;
  compteAdministratif: { depenses: Dep[]; recettes: Rec[]; totalDepenses: Omit<Dep, "code" | "libelle" | "taux">; totalRecettes: Omit<Rec, "code" | "libelle" | "taux">; resultatBudgetaire: number };
  compteDeGestion: { depenses: G[]; recettes: G[]; totalDepenses: Omit<G, "code" | "libelle">; totalRecettes: Omit<G, "code" | "libelle">; rejets: number; tresorerie: { debut: number; encaissements: number; decaissements: number; fin: number } };
  concordance: { concordant: boolean; ecarts: { nature: string; code: string; libelle: string; ordonnateur: number; comptable: number; ecart: number; explication: string }[] };
};
const th = "p-2 text-right";

// Comptes de fin d'exercice : compte administratif (ordonnateur), compte de gestion (agent comptable), concordance.
export function Comptes({ clientId, exercice, nom, role }: { clientId: string; exercice: number; nom: string; role: string }) {
  const [d, setD] = useState<D | null>(null);
  const [treso, setTreso] = useState("");
  const charger = useCallback(() => json(`/api/secteur-public/comptes?clientId=${clientId}&exercice=${exercice}`).then((x: D) => { setD(x); setTreso(String(x.tresorerieDebut || "")); }).catch((e) => toast.error(e.message)), [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);
  const put = async (b: object, ok: string) => { try { await json("/api/secteur-public/comptes", { method: "PUT", body: JSON.stringify({ clientId, exercice, ...b }) }); toast.success(ok); charger(); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;
  const ca = d.compteAdministratif, cg = d.compteDeGestion;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <label className="text-sm">Trésorerie de l&apos;agent comptable au 1er janvier <input value={treso} onChange={(e) => setTreso(e.target.value)} onBlur={() => Number(treso) !== d.tresorerieDebut && put({ tresorerieDebut: Number(treso) || 0 }, "Trésorerie d'ouverture enregistrée")} disabled={!!d.arreteLe} className={`${champ} ml-1 w-40 text-right`} /> F</label>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer size={13} /> Imprimer</button>
        {d.arreteLe ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]"><Lock size={13} /> Comptes arrêtés le {dateFr(d.arreteLe)}</span>
          : (role === "ADMIN" || role === "EXPERT") && <button onClick={async () => (await confirmer(d.concordance.concordant ? "Arrêter les comptes de l'exercice ?" : "Les deux comptes ne concordent pas. Arrêter quand même ?")) && put({ arreter: true }, "Comptes arrêtés")} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Lock size={13} /> Arrêter les comptes</button>}
      </div>

      <div className={`apix-card p-4 text-sm ${d.concordance.concordant ? "" : "border-[#B45309]"}`}>
        {d.concordance.concordant ? <p className="flex items-center gap-1 font-semibold text-[#15803D]"><CheckCircle2 size={15} /> Le compte administratif et le compte de gestion concordent.</p> : <>
          <p className="mb-2 flex items-center gap-1 font-semibold text-[#B45309]"><AlertTriangle size={15} /> {d.concordance.ecarts.length} écart(s) entre l&apos;ordonnateur et l&apos;agent comptable</p>
          <table className="w-full"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Nature</th><th className="p-2">Ligne</th><th className={th}>Ordonnateur</th><th className={th}>Comptable</th><th className={th}>Écart</th><th className="p-2">Explication probable</th></tr></thead>
            <tbody>{d.concordance.ecarts.map((e) => <tr key={e.nature + e.code} className="border-b border-border"><td className="p-2">{e.nature}</td><td className="p-2">{e.code} {e.libelle}</td><td className={th}>{f(e.ordonnateur)}</td><td className={th}>{f(e.comptable)}</td><td className={`${th} font-semibold`}>{f(e.ecart)}</td><td className="p-2 text-xs">{e.explication}</td></tr>)}</tbody></table></>}
      </div>

      <div className="apix-card overflow-x-auto p-5">
        <p className="mb-1 text-lg font-bold">Compte administratif de l&apos;ordonnateur · {nom} · exercice {exercice}</p>
        <p className="mb-3 font-semibold">Dépenses</p>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Libellé</th><th className={th}>Prévisions définitives</th><th className={th}>Engagements</th><th className={th}>Mandats émis</th><th className={th}>Restes à mandater</th><th className={th}>Crédits non engagés</th><th className={th}>Taux d&apos;exécution</th></tr></thead>
          <tbody>{ca.depenses.map((l) => <tr key={l.code} className="border-b border-border"><td className="p-2">{l.code}</td><td className="p-2">{l.libelle}</td><td className={th}>{f(l.previsions)}</td><td className={th}>{f(l.engagements)}</td><td className={th}>{f(l.mandats)}</td><td className={th}>{f(l.resteAMandater)}</td><td className={th}>{f(l.creditsNonEngages)}</td><td className={th}>{l.taux} %</td></tr>)}
            <tr className="bg-muted/50 font-bold"><td className="p-2" colSpan={2}>Total</td><td className={th}>{f(ca.totalDepenses.previsions)}</td><td className={th}>{f(ca.totalDepenses.engagements)}</td><td className={th}>{f(ca.totalDepenses.mandats)}</td><td className={th}>{f(ca.totalDepenses.resteAMandater)}</td><td className={th}>{f(ca.totalDepenses.creditsNonEngages)}</td><td /></tr></tbody></table>
        <p className="mb-3 mt-5 font-semibold">Recettes</p>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Libellé</th><th className={th}>Prévisions définitives</th><th className={th}>Titres émis</th><th className={th}>Écart sur prévisions</th><th className={th}>Taux de réalisation</th></tr></thead>
          <tbody>{ca.recettes.map((l) => <tr key={l.code} className="border-b border-border"><td className="p-2">{l.code}</td><td className="p-2">{l.libelle}</td><td className={th}>{f(l.previsions)}</td><td className={th}>{f(l.titres)}</td><td className={th}>{f(l.ecart)}</td><td className={th}>{l.taux} %</td></tr>)}
            <tr className="bg-muted/50 font-bold"><td className="p-2" colSpan={2}>Total</td><td className={th}>{f(ca.totalRecettes.previsions)}</td><td className={th}>{f(ca.totalRecettes.titres)}</td><td className={th}>{f(ca.totalRecettes.ecart)}</td><td /></tr></tbody></table>
        <p className={`mt-4 font-bold ${ca.resultatBudgetaire < 0 ? "text-[#B91C1C]" : ""}`}>Résultat budgétaire de l&apos;exercice (titres émis − mandats émis) : {f(ca.resultatBudgetaire)} F</p>
      </div>

      <div className="apix-card overflow-x-auto p-5">
        <p className="mb-1 text-lg font-bold">Compte de gestion de l&apos;agent comptable · {nom} · exercice {exercice}</p>
        <div className="grid gap-6 lg:grid-cols-2">{([["Dépenses", cg.depenses, cg.totalDepenses, "Mandats pris en charge", "Payés", "Restes à payer"], ["Recettes", cg.recettes, cg.totalRecettes, "Titres pris en charge", "Recouvrés", "Restes à recouvrer"]] as const).map(([titre, l, t, c1, c2, c3]) => (
          <div key={titre}><p className="mb-2 font-semibold">{titre}</p><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Ligne</th><th className={th}>{c1}</th><th className={th}>{c2}</th><th className={th}>{c3}</th></tr></thead>
            <tbody>{l.map((x) => <tr key={x.code} className="border-b border-border"><td className="p-2">{x.code} {x.libelle}</td><td className={th}>{f(x.prisEnCharge)}</td><td className={th}>{f(x.regle)}</td><td className={th}>{f(x.reste)}</td></tr>)}
              <tr className="bg-muted/50 font-bold"><td className="p-2">Total</td><td className={th}>{f(t.prisEnCharge)}</td><td className={th}>{f(t.regle)}</td><td className={th}>{f(t.reste)}</td></tr></tbody></table></div>))}</div>
        <p className="mb-2 mt-5 font-semibold">Situation de trésorerie</p>
        <table className="w-full max-w-lg text-sm"><tbody>
          <tr className="border-b border-border"><td className="p-2">Trésorerie au 1er janvier</td><td className={th}>{f(cg.tresorerie.debut)}</td></tr>
          <tr className="border-b border-border"><td className="p-2">+ Recouvrements de l&apos;exercice</td><td className={th}>{f(cg.tresorerie.encaissements)}</td></tr>
          <tr className="border-b border-border"><td className="p-2">− Paiements de l&apos;exercice</td><td className={th}>{f(cg.tresorerie.decaissements)}</td></tr>
          <tr className="bg-muted/50 font-bold"><td className="p-2">Trésorerie au 31 décembre</td><td className={th}>{f(cg.tresorerie.fin)}</td></tr></tbody></table>
        <p className="mt-3 text-xs text-muted-foreground">{cg.rejets} rejet(s) du comptable au cours de l&apos;exercice. À rapprocher de la balance et des relevés bancaires de l&apos;agent comptable ; opérations hors budget non comprises.</p>
      </div>
      <p className="text-xs text-muted-foreground">Présentation de travail établie à partir des opérations budgétaires suivies dans Cabinet 360. Le format réglementaire de production à la Cour des comptes est à vérifier pour chaque entité.</p>
    </div>
  );
}
