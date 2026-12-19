"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import type { Inventaire } from "@/lib/ebnl/smt";

type L = { ref: string; libelle: string; note?: string; montant: number; total?: boolean };
type JL = { date: string; libelle: string; recette: number; depense: number; colonne: string; solde: number };
type D = { annee: number; inventaire: Inventaire; inventaireSaisi: boolean; n: { journal: { report: number; lignes: JL[]; totaux: Record<string, number>; recettes: number; depenses: number; soldeAReporter: number }; compteDeResultat: { lignes: L[] }; bilan: { actif: L[]; passif: L[]; autresFondsPropresNegatifs: boolean } }; n1: { compteDeResultat: { lignes: L[] }; bilan: { actif: L[]; passif: L[] } }; amortissements: { designation: string; montant: number; dotation: number; cumul: number; vnc: number }[] };
const f = (n?: number) => (n === undefined ? "" : Math.round(n).toLocaleString("fr-FR"));
const th = "p-2 text-right";
const champ = "rounded-lg border border-border bg-background px-2 py-1 text-sm";
const RECETTES = ["Cotisations", "Subventions", "Autres recettes"];
const DEPENSES = ["Matériel, mobilier et autres", "Achats de biens liés à l'activité", "Autres achats", "Transport", "Services extérieurs", "Salaires", "Autres dépenses"];

// Système minimal de trésorerie (SYCEBNL, chapitre 4) : journal unique, inventaire de fin d'exercice, bilan et compte de résultat.
export function SmtEbnl({ clientId, annee }: { clientId: string; annee: number }) {
  const [d, setD] = useState<D | null>(null);
  const [inv, setInv] = useState<Inventaire | null>(null);
  const charger = useCallback(() => fetch(`/api/ebnl/smt?clientId=${clientId}&annee=${annee}`).then((r) => r.json()).then((x: D) => { setD(x); setInv(x.inventaire); }).catch(() => {}), [clientId, annee]);
  useEffect(() => { setD(null); charger(); }, [charger]);
  const enregistrer = async () => {
    const r = await fetch("/api/ebnl/smt", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, annee, ...inv }) });
    if (r.ok) { toast.success("Inventaire enregistré"); charger(); } else toast.error((await r.json()).error ?? "Erreur");
  };
  if (!d || !inv) return <p className="apix-card p-4 text-sm text-muted-foreground">Chargement du système minimal…</p>;
  const maj = <K extends keyof Inventaire>(k: K, i: number, champ2: string, v: string | number) => setInv({ ...inv, [k]: inv[k].map((x, j) => (j === i ? { ...x, [champ2]: v } : x)) });
  const suppr = <K extends keyof Inventaire>(k: K, i: number) => setInv({ ...inv, [k]: inv[k].filter((_, j) => j !== i) });
  const ajout = <K extends keyof Inventaire>(k: K, v: Inventaire[K][number]) => setInv({ ...inv, [k]: [...inv[k], v] });
  const etat = (titre: string, n: L[], n1: L[]) => (
    <div className="overflow-x-auto"><p className="mb-2 text-sm font-bold">{titre}</p>
      <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Libellé</th><th className="p-2">Note</th><th className={th}>Exercice {annee}</th><th className={th}>Exercice {annee - 1}</th></tr></thead>
        <tbody>{n.map((l, i) => <tr key={l.ref} className={`border-b border-border ${l.total ? "bg-muted/50 font-bold" : ""}`}><td className="p-2 text-xs text-muted-foreground">{l.ref}</td><td className="p-2">{l.libelle}</td><td className="p-2 text-xs">{l.note ?? ""}</td><td className={th}>{f(l.montant)}</td><td className={th}>{f(n1[i]?.montant)}</td></tr>)}</tbody></table></div>
  );
  const j = d.n.journal;
  return (
    <div className="apix-card space-y-5 p-4">
      <div><p className="font-semibold">Système minimal de trésorerie · exercice {annee}</p>
        <p className="text-xs text-muted-foreground">Pour les petites entités éligibles : journal unique tiré des mouvements de caisse (57) et de banque (52), inventaire de fin d&apos;exercice saisi ci-dessous (immobilisations, stocks, créances, dettes, dotation), puis bilan et compte de résultat simplifiés.</p></div>

      <div className="grid gap-4 xl:grid-cols-2">{etat("Compte de résultat", d.n.compteDeResultat.lignes, d.n1.compteDeResultat.lignes)}
        <div className="space-y-3">{etat("Bilan — Actif", d.n.bilan.actif, d.n1.bilan.actif)}{etat("Bilan — Passif", d.n.bilan.passif, d.n1.bilan.passif)}
          <p className={`text-xs ${d.n.bilan.autresFondsPropresNegatifs ? "font-semibold text-[#B45309]" : "text-muted-foreground"}`}>« Autres fonds propres » équilibre le bilan : ce sont les fonds propres accumulés les années précédentes.{d.n.bilan.autresFondsPropresNegatifs ? " Ils sont négatifs : vérifiez l'inventaire (dettes, dotation) et le report à nouveau." : ""}</p></div></div>

      <div className="overflow-x-auto"><p className="mb-2 text-sm font-bold">Note 4 · Journal unique de trésorerie</p>
        <table className="w-full text-xs"><thead><tr className="border-b border-border text-left text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Libellé</th><th className={th}>Recettes</th><th className={th}>Dépenses</th><th className={th}>Solde</th>{RECETTES.map((c) => <th key={c} className={th}>{c}</th>)}{DEPENSES.map((c) => <th key={c} className={th}>{c}</th>)}</tr></thead>
          <tbody><tr className="border-b border-border font-semibold"><td className="p-2" /><td className="p-2">Report à nouveau</td><td /><td /><td className={th}>{f(j.report)}</td><td colSpan={10} /></tr>
            {j.lignes.map((l, i) => <tr key={i} className="border-b border-border"><td className="p-2">{l.date}</td><td className="p-2">{l.libelle}</td><td className={th}>{l.recette ? f(l.recette) : ""}</td><td className={th}>{l.depense ? f(l.depense) : ""}</td><td className={th}>{f(l.solde)}</td>{[...RECETTES, ...DEPENSES].map((c) => <td key={c} className={th}>{l.colonne === c ? f(l.recette || l.depense) : ""}</td>)}</tr>)}
            <tr className="bg-muted/50 font-bold"><td className="p-2" /><td className="p-2">Totaux · solde à reporter</td><td className={th}>{f(j.recettes)}</td><td className={th}>{f(j.depenses)}</td><td className={th}>{f(j.soldeAReporter)}</td>{[...RECETTES, ...DEPENSES].map((c) => <td key={c} className={th}>{f(j.totaux[c])}</td>)}</tr></tbody></table></div>

      <div className="space-y-4 print:hidden">
        <div className="flex items-center justify-between"><p className="text-sm font-bold">Inventaire au 31 décembre {annee}{d.inventaireSaisi ? "" : " (non encore saisi)"}</p><button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-1 text-xs"><Save size={13} /> Enregistrer l&apos;inventaire</button></div>
        <div><p className="mb-1 text-xs font-semibold">Note 1 · Immobilisations (amorties en linéaire au prorata des mois)</p>
          {inv.immobilisations.map((x, i) => { const a = d.amortissements[i]; return <div key={i} className="mb-1 flex flex-wrap items-center gap-2"><input value={x.designation} onChange={(e) => maj("immobilisations", i, "designation", e.target.value)} placeholder="Désignation" className={`${champ} w-48`} /><input value={x.montant || ""} onChange={(e) => maj("immobilisations", i, "montant", Number(e.target.value) || 0)} placeholder="Montant" className={`${champ} w-28 text-right`} /><input type="date" value={x.dateAcquisition} onChange={(e) => maj("immobilisations", i, "dateAcquisition", e.target.value)} className={champ} aria-label="Date d'acquisition" /><input value={x.dureeAns || ""} onChange={(e) => maj("immobilisations", i, "dureeAns", Number(e.target.value) || 0)} placeholder="Durée (ans)" className={`${champ} w-24 text-right`} /><input type="date" value={x.dateSortie ?? ""} onChange={(e) => maj("immobilisations", i, "dateSortie", e.target.value)} className={champ} aria-label="Date de sortie" /><input value={x.prixCession ?? ""} onChange={(e) => maj("immobilisations", i, "prixCession", Number(e.target.value) || 0)} placeholder="Prix de cession" className={`${champ} w-28 text-right`} />{a && <span className="text-xs text-muted-foreground">dotation {f(a.dotation)} · valeur nette {f(a.vnc)}</span>}<button onClick={() => suppr("immobilisations", i)} aria-label="Supprimer"><Trash2 size={13} /></button></div>; })}
          <button onClick={() => ajout("immobilisations", { designation: "", montant: 0, dateAcquisition: `${annee}-01-01`, dureeAns: 5 })} className="inline-flex items-center gap-1 text-xs underline"><Plus size={12} /> Ajouter</button></div>
        <div><p className="mb-1 text-xs font-semibold">Note 2 · Stock final</p>
          {inv.stocks.map((x, i) => <div key={i} className="mb-1 flex flex-wrap items-center gap-2"><input value={x.reference ?? ""} onChange={(e) => maj("stocks", i, "reference", e.target.value)} placeholder="Réf." className={`${champ} w-20`} /><input value={x.designation} onChange={(e) => maj("stocks", i, "designation", e.target.value)} placeholder="Désignation" className={`${champ} w-48`} /><input value={x.quantite || ""} onChange={(e) => maj("stocks", i, "quantite", Number(e.target.value) || 0)} placeholder="Quantité" className={`${champ} w-24 text-right`} /><input value={x.prixUnitaire || ""} onChange={(e) => maj("stocks", i, "prixUnitaire", Number(e.target.value) || 0)} placeholder="Prix unitaire" className={`${champ} w-28 text-right`} /><span className="text-xs">{f(x.quantite * x.prixUnitaire)}</span><button onClick={() => suppr("stocks", i)} aria-label="Supprimer"><Trash2 size={13} /></button></div>)}
          <button onClick={() => ajout("stocks", { designation: "", quantite: 0, prixUnitaire: 0 })} className="inline-flex items-center gap-1 text-xs underline"><Plus size={12} /> Ajouter</button></div>
        <div className="grid gap-4 md:grid-cols-2">{(["creances", "dettes"] as const).map((k) => <div key={k}><p className="mb-1 text-xs font-semibold">Note 3 · {k === "creances" ? "Créances (adhérents, usagers, autres débiteurs)" : "Dettes (fournisseurs et autres créditeurs)"} au 31 décembre</p>
          {inv[k].map((x, i) => <div key={i} className="mb-1 flex items-center gap-2"><input value={x.nom} onChange={(e) => maj(k, i, "nom", e.target.value)} placeholder="Nom" className={`${champ} flex-1`} /><input value={x.montant || ""} onChange={(e) => maj(k, i, "montant", Number(e.target.value) || 0)} placeholder="Montant" className={`${champ} w-28 text-right`} /><button onClick={() => suppr(k, i)} aria-label="Supprimer"><Trash2 size={13} /></button></div>)}
          <button onClick={() => ajout(k, { nom: "", montant: 0 })} className="inline-flex items-center gap-1 text-xs underline"><Plus size={12} /> Ajouter</button></div>)}</div>
        <div><p className="mb-1 text-xs font-semibold">Note 5 · Dotation</p>
          {inv.dotations.map((x, i) => <div key={i} className="mb-1 flex flex-wrap items-center gap-2"><input value={x.nom} onChange={(e) => maj("dotations", i, "nom", e.target.value)} placeholder="Nom et prénoms du membre" className={`${champ} w-56`} /><input value={x.nationalite ?? ""} onChange={(e) => maj("dotations", i, "nationalite", e.target.value)} placeholder="Nationalité" className={`${champ} w-32`} /><select value={x.nature} onChange={(e) => maj("dotations", i, "nature", e.target.value)} className={champ}><option value="NON_CONSOMPTIBLE">Dotation non consomptible</option><option value="DROIT_ENTREE">Droit d&apos;entrée</option><option value="CONSOMPTIBLE">Dotation consomptible</option></select><input value={x.montant || ""} onChange={(e) => maj("dotations", i, "montant", Number(e.target.value) || 0)} placeholder="Montant" className={`${champ} w-28 text-right`} /><button onClick={() => suppr("dotations", i)} aria-label="Supprimer"><Trash2 size={13} /></button></div>)}
          <button onClick={() => ajout("dotations", { nom: "", nature: "NON_CONSOMPTIBLE", montant: 0 })} className="inline-flex items-center gap-1 text-xs underline"><Plus size={12} /> Ajouter</button></div>
      </div>
    </div>
  );
}
