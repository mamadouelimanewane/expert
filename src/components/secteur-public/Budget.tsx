"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, Plus, Printer } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, f, json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";

type Ligne = { id: string; nature: string; code: string; libelle: string; ouverts: number; engage: number; liquide: number; ordonnance: number; paye: number; disponible: number; resteAPayer: number; taux: number; tauxRecouvrement: number };
type Tot = { ouverts: number; engage: number; liquide: number; ordonnance: number; paye: number; disponible: number; resteAPayer: number };
type Op = { id: string; numero: number; nature: string; ligneId: string; tiers: string; objet: string; engage: number; liquide: number; ordonnance: number; paye: number; visaComptable: boolean; motifRejet: string | null; phase: string };
type Donnees = { operations: Op[]; execution: { lignes: Ligne[]; depenses: Tot; recettes: Tot; soldeExecution: number; alertes: string[] } };

// Exécution du budget d'un établissement public ou d'une agence (comptabilité publique).
export function Budget({ clientId, exercice, nom, role }: { clientId: string; exercice: number; nom: string; role: string }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [l, setL] = useState({ nature: "DEPENSE", code: "", libelle: "", creditInitial: "" });
  const [o, setO] = useState({ ligneId: "", tiers: "", objet: "", montant: "", piece: "" });
  const comptable = role === "ADMIN" || role === "EXPERT";
  const charger = useCallback(() => json(`/api/secteur-public/budget?clientId=${clientId}&exercice=${exercice}`).then(setD).catch((e) => toast.error(e.message)), [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);
  const appel = async (u: string, m: string, b: unknown, ok?: string) => { try { await json(u, { method: m, body: JSON.stringify(b) }); if (ok) toast.success(ok); charger(); return true; } catch (e) { toast.error((e as Error).message); return false; } };
  const ajouterLigne = async () => { if (await appel("/api/secteur-public/budget", "POST", { clientId, exercice, ...l, creditInitial: Number(l.creditInitial) || 0 }, "Ligne ajoutée")) setL({ ...l, code: "", libelle: "", creditInitial: "" }); };
  const modifier = (ligne: Ligne) => { const v = prompt(`Variation des crédits de la ligne ${ligne.code} (positive ou négative, en F) :`); if (v && Number(v)) appel(`/api/secteur-public/budget/lignes/${ligne.id}`, "PATCH", { variation: Number(v) }, "Crédits modifiés"); };
  const nouvelleOp = async () => { if (await appel("/api/secteur-public/budget/operations", "POST", { ...o, montant: Number(o.montant), piece: o.piece || null }, "Opération enregistrée")) setO({ ...o, tiers: "", objet: "", montant: "", piece: "" }); };
  const etape = (op: Op, e: string) => {
    let montant = 0, motif: string | undefined;
    if (e === "LIQUIDER") montant = op.engage - op.liquide;
    if (e === "ORDONNANCER") montant = op.nature === "RECETTE" ? op.engage : op.liquide - op.ordonnance;
    if (e === "PAYER") montant = op.ordonnance - op.paye;
    if (["LIQUIDER", "ORDONNANCER", "PAYER"].includes(e)) { const v = prompt("Montant :", String(montant)); if (v === null) return; montant = Number(v); }
    if (e === "REJETER") { motif = prompt("Motif du rejet :") ?? undefined; if (!motif) return; }
    appel(`/api/secteur-public/budget/operations/${op.id}`, "PATCH", { etape: e, montant, motif });
  };
  if (!d) return <LoadingState />;
  const ex = d.execution;
  const lignes = (n: string) => ex.lignes.filter((x) => x.nature === n);
  const actions = (op: Op) => {
    const b: [string, string][] = [];
    if (op.nature === "DEPENSE") {
      if (op.liquide < op.engage && !op.visaComptable) b.push(["LIQUIDER", "Liquider"]);
      if (op.ordonnance < op.liquide && !op.visaComptable) b.push(["ORDONNANCER", "Mandater"]);
    }
    if (op.nature === "RECETTE" && op.ordonnance === 0 && !op.visaComptable) b.push(["ORDONNANCER", "Émettre le titre"]);
    if (op.ordonnance > 0 && !op.visaComptable && comptable) b.push(["VISER", op.nature === "RECETTE" ? "Prendre en charge" : "Viser"], ["REJETER", "Rejeter"]);
    if (op.visaComptable && op.paye < op.ordonnance && comptable) b.push(["PAYER", op.nature === "RECETTE" ? "Recouvrer" : "Payer"]);
    return b;
  };
  const tableau = (n: string, titre: string) => (
    <div className="apix-card overflow-x-auto p-5">
      <p className="mb-3 font-semibold">{titre}</p>
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Libellé</th><th className="p-2 text-right">{n === "RECETTE" ? "Prévisions" : "Crédits ouverts"}</th>{n === "DEPENSE" && <><th className="p-2 text-right">Engagé</th><th className="p-2 text-right">Liquidé</th></>}<th className="p-2 text-right">{n === "RECETTE" ? "Titres émis" : "Mandaté"}</th><th className="p-2 text-right">{n === "RECETTE" ? "Recouvré" : "Payé"}</th><th className="p-2 text-right">{n === "RECETTE" ? "Reste à recouvrer" : "Disponible"}</th><th className="p-2 text-right">Taux</th><th className="p-2 print:hidden" /></tr></thead>
        <tbody>{lignes(n).map((x) => <tr key={x.id} className="border-b border-border"><td className="p-2">{x.code}</td><td className="p-2">{x.libelle}</td><td className="p-2 text-right">{f(x.ouverts)}</td>{n === "DEPENSE" && <><td className="p-2 text-right">{f(x.engage)}</td><td className="p-2 text-right">{f(x.liquide)}</td></>}<td className="p-2 text-right">{f(x.ordonnance)}</td><td className="p-2 text-right">{f(x.paye)}</td><td className={`p-2 text-right ${x.disponible < 0 ? "font-bold text-[#B91C1C]" : ""}`}>{f(n === "RECETTE" ? x.resteAPayer : x.disponible)}</td><td className="p-2 text-right">{n === "RECETTE" ? `${x.taux} % émis · ${x.tauxRecouvrement} % recouvré` : `${x.taux} %`}</td><td className="p-2 text-right print:hidden"><button onClick={() => modifier(x)} className="text-xs underline">Modifier les crédits</button></td></tr>)}</tbody>
      </table>
      {!lignes(n).length && <p className="text-sm text-muted-foreground">Aucune ligne.</p>}
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Crédits de dépenses</p><p className="text-xl font-bold">{f(ex.depenses.ouverts)} F</p><p className="text-xs">Engagés {f(ex.depenses.engage)} · disponibles {f(ex.depenses.disponible)}</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Dépenses payées</p><p className="text-xl font-bold">{f(ex.depenses.paye)} F</p><p className="text-xs">Mandats à payer {f(ex.depenses.resteAPayer)}</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Recettes recouvrées</p><p className="text-xl font-bold">{f(ex.recettes.paye)} F</p><p className="text-xs">Prévues {f(ex.recettes.ouverts)} · à recouvrer {f(ex.recettes.resteAPayer)}</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Solde d'exécution (trésorerie)</p><p className={`text-xl font-bold ${ex.soldeExecution < 0 ? "text-[#B91C1C]" : ""}`}>{f(ex.soldeExecution)} F</p></div>
      </div>
      {ex.alertes.map((a) => <p key={a} className="flex items-center gap-1 text-sm text-[#B91C1C]"><AlertTriangle size={14} /> {a}</p>)}
      <div className="flex gap-2 print:hidden"><a href={`/api/secteur-public/budget?clientId=${clientId}&exercice=${exercice}&format=csv`} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Download size={13} /> État d'exécution (CSV)</a><button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer size={13} /> Imprimer</button></div>
      <p className="hidden text-lg font-bold print:block">{nom} · état d'exécution du budget {exercice}</p>
      {tableau("DEPENSE", "Dépenses")}
      {tableau("RECETTE", "Recettes")}

      <div className="grid gap-6 lg:grid-cols-3 print:hidden">
        <div className="apix-card space-y-2 p-5 text-sm">
          <p className="font-semibold">Ajouter une ligne au budget {exercice}</p>
          <select value={l.nature} onChange={(e) => setL({ ...l, nature: e.target.value })} className={`${champ} w-full`}><option value="DEPENSE">Dépense</option><option value="RECETTE">Recette</option></select>
          <div className="flex gap-2"><input placeholder="Code" value={l.code} onChange={(e) => setL({ ...l, code: e.target.value })} className={`${champ} w-24`} /><input placeholder="Libellé" value={l.libelle} onChange={(e) => setL({ ...l, libelle: e.target.value })} className={`${champ} flex-1`} /></div>
          <input placeholder="Crédit initial (F)" value={l.creditInitial} onChange={(e) => setL({ ...l, creditInitial: e.target.value })} className={`${champ} w-full`} />
          <button onClick={ajouterLigne} disabled={!l.code || !l.libelle} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Ajouter</button>
        </div>
        <div className="apix-card space-y-2 p-5 text-sm lg:col-span-2">
          <p className="font-semibold">Nouvelle opération</p>
          <p className="text-xs text-muted-foreground">Une dépense commence par l'engagement, contrôlé sur les crédits disponibles ; une recette par l'émission du titre. Le visa, le rejet et le paiement relèvent du comptable (rôles expert et administrateur).</p>
          <select value={o.ligneId} onChange={(e) => setO({ ...o, ligneId: e.target.value })} className={`${champ} w-full`}><option value="">Ligne budgétaire…</option>{ex.lignes.map((x) => <option key={x.id} value={x.id}>{x.nature === "RECETTE" ? "Recette" : "Dépense"} · {x.code} {x.libelle}{x.nature === "DEPENSE" ? ` (disponible ${f(x.disponible)} F)` : ""}</option>)}</select>
          <div className="flex flex-wrap gap-2"><input placeholder="Tiers (fournisseur, débiteur)" value={o.tiers} onChange={(e) => setO({ ...o, tiers: e.target.value })} className={`${champ} flex-1`} /><input placeholder="Objet" value={o.objet} onChange={(e) => setO({ ...o, objet: e.target.value })} className={`${champ} flex-1`} /><input placeholder="Montant (F)" value={o.montant} onChange={(e) => setO({ ...o, montant: e.target.value })} className={`${champ} w-36`} /><input placeholder="Pièce (bon, marché…)" value={o.piece} onChange={(e) => setO({ ...o, piece: e.target.value })} className={`${champ} w-40`} /></div>
          <button onClick={nouvelleOp} disabled={!o.ligneId || !o.tiers || !o.objet || !Number(o.montant)} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Enregistrer</button>
        </div>
      </div>

      <div className="apix-card overflow-x-auto p-5 print:hidden">
        <p className="mb-3 font-semibold">Opérations</p>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">N°</th><th className="p-2">Tiers et objet</th><th className="p-2 text-right">Engagé</th><th className="p-2 text-right">Liquidé</th><th className="p-2 text-right">Mandaté / émis</th><th className="p-2 text-right">Payé / recouvré</th><th className="p-2">Phase</th><th className="p-2" /></tr></thead>
          <tbody>{d.operations.map((op) => <tr key={op.id} className="border-b border-border"><td className="p-2">{op.nature === "RECETTE" ? "R" : "D"}-{op.numero}</td><td className="p-2"><b>{op.tiers}</b><br /><span className="text-xs text-muted-foreground">{op.objet}</span></td><td className="p-2 text-right">{f(op.engage)}</td><td className="p-2 text-right">{f(op.liquide)}</td><td className="p-2 text-right">{f(op.ordonnance)}</td><td className="p-2 text-right">{f(op.paye)}</td><td className="p-2">{op.phase}{op.motifRejet && <p className="text-xs text-[#B91C1C]">Rejet : {op.motifRejet}</p>}</td><td className="p-2 text-right"><div className="flex flex-wrap justify-end gap-1">{actions(op).map(([e, lib]) => <button key={e} onClick={() => etape(op, e)} className="rounded-lg border border-border px-2 py-1 text-xs">{lib}</button>)}</div></td></tr>)}</tbody>
        </table>
        {!d.operations.length && <p className="text-sm text-muted-foreground">Aucune opération.</p>}
      </div>
    </div>
  );
}
