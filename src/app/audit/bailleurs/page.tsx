"use client";

import { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { champ, dateFr, Pastille, SelecteurClient, Tuile, Vide } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { jourIso, useCollection } from "@/components/travail/collection";
import { CONTROLES_ELIGIBILITE, depenseVide, etatDepenses, executionBudget, lireDepenses, type Depense, type LigneBudget } from "@/lib/audit/bailleurs";

type Projet = { bailleur: string; intitule: string; reference: string | null; devise: string; debut: string | null; fin: string | null; lignes: LigneBudget[] | null; depenses: Depense[] | null; statut: string };
const STATUT: Record<Depense["statut"], [string, "gris" | "vert" | "rouge" | "ambre"]> = { A_CONTROLER: ["À contrôler", "gris"], ELIGIBLE: ["Éligible", "vert"], INELIGIBLE: ["Inéligible", "rouge"], A_JUSTIFIER: ["À justifier", "ambre"] };

export default function BailleursPage() {
  const { d, creer, maj, supprimer } = useCollection<Projet>("/api/audit/bailleurs");
  const [n, setN] = useState({ clientId: "", bailleur: "", intitule: "", reference: "", devise: "XOF", debut: "", fin: "" });
  const [ouvert, setOuvert] = useState<string | null>(null);
  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const ajouter = async () => { const id = await creer({ ...n, debut: n.debut || null, fin: n.fin || null, lignes: [], depenses: [] }); if (id) setOuvert(id); };
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Projets financés par les bailleurs" description="Budget de la convention, dépenses présentées, contrôle d'éligibilité pièce par pièce et état des dépenses contrôlées. Les règles d'éligibilité sont celles de la convention : relisez-la avant de conclure. Pour le rapport lui-même, créez une mission de procédures convenues." />
      <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-4">
        <SelecteurClient clients={d.clients} valeur={n.clientId} onChange={(clientId) => setN({ ...n, clientId })} libelle="Entité bénéficiaire" />
        <label className="block text-sm font-medium">Bailleur<input className={champ} value={n.bailleur} onChange={(e) => setN({ ...n, bailleur: e.target.value })} /></label>
        <label className="block text-sm font-medium md:col-span-2">Intitulé du projet<input className={champ} value={n.intitule} onChange={(e) => setN({ ...n, intitule: e.target.value })} /></label>
        <label className="block text-sm font-medium">Référence de la convention<input className={champ} value={n.reference} onChange={(e) => setN({ ...n, reference: e.target.value })} /></label>
        <label className="block text-sm font-medium">Devise<input className={champ} value={n.devise} maxLength={3} onChange={(e) => setN({ ...n, devise: e.target.value.toUpperCase() })} /></label>
        <label className="block text-sm font-medium">Début d&apos;éligibilité<input type="date" className={champ} value={n.debut} onChange={(e) => setN({ ...n, debut: e.target.value })} /></label>
        <label className="block text-sm font-medium">Fin d&apos;éligibilité<input type="date" className={champ} value={n.fin} onChange={(e) => setN({ ...n, fin: e.target.value })} /></label>
        <button disabled={!n.clientId || n.bailleur.length < 2 || n.intitule.length < 2} onClick={ajouter} className="apix-btn rounded-lg px-4 py-2 text-sm md:col-span-4 md:justify-self-end">Créer le projet</button>
      </div>
      {d.elements.length === 0 ? <Vide>Aucun projet.</Vide> : <div className="space-y-3">{d.elements.map((p) => <Carte key={p.id} p={p} cabinet={d.cabinet} ouvert={ouvert === p.id} basculer={() => setOuvert(ouvert === p.id ? null : p.id)} enregistrer={(x) => maj(p.id, x, "Projet enregistré.")} supprimer={() => supprimer(p.id, "Supprimer ce projet et ses dépenses ?")} />)}</div>}
    </div>
  );
}

function Carte({ p, cabinet, ouvert, basculer, enregistrer, supprimer }: { p: Projet & { id: string; client: string }; cabinet: string; ouvert: boolean; basculer: () => void; enregistrer: (x: object) => void; supprimer: () => void }) {
  const [lignes, setLignes] = useState<LigneBudget[]>(p.lignes ?? []);
  const [dep, setDep] = useState<Depense[]>(p.depenses ?? []);
  const [import_, setImport] = useState("");
  const [filtre, setFiltre] = useState("");
  const [etat, setEtat] = useState<string | null>(null);
  const ex = executionBudget({ lignes, depenses: dep, debut: p.debut ? new Date(p.debut) : null, fin: p.fin ? new Date(p.fin) : null });
  const f = (x: number) => `${Math.round(x).toLocaleString("fr-FR")} ${p.devise}`;
  const majD = (id: string, x: Partial<Depense>) => setDep(dep.map((y) => (y.id === id ? { ...y, ...x } : y)));
  const visibles = filtre ? dep.filter((x) => x.statut === filtre) : dep;
  return (
    <div className="apix-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={basculer} className="text-left"><span className="font-semibold">{p.intitule}</span><span className="block text-xs text-muted-foreground">{p.client} · {p.bailleur}{p.reference ? ` · ${p.reference}` : ""} · {dateFr(jourIso(p.debut))} au {dateFr(jourIso(p.fin))}</span></button>
        <div className="flex items-center gap-2"><Pastille>{f(ex.totaux.depenses)} présentés</Pastille><Pastille ton={ex.totaux.ineligibles ? "rouge" : "vert"}>{f(ex.totaux.ineligibles)} inéligibles</Pastille><button onClick={supprimer} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
      </div>
      {ouvert && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5"><Tuile libelle="Budget" valeur={f(ex.totaux.budget)} /><Tuile libelle="Éligibles" valeur={f(ex.totaux.eligibles)} /><Tuile libelle="Inéligibles" valeur={f(ex.totaux.ineligibles)} /><Tuile libelle="À justifier" valeur={f(ex.totaux.aJustifier)} /><Tuile libelle="À contrôler" valeur={f(ex.totaux.aControler)} /></div>
          {ex.alertes.map((a, i) => <p key={i} className="text-sm text-amber-700 dark:text-amber-300">{a}</p>)}
          <div>
            <p className="mb-1 font-medium">Budget de la convention</p>
            <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-1">Code</th><th className="p-1">Ligne</th><th className="p-1 text-right">Budget</th><th className="p-1 text-right">Présenté</th><th className="p-1 text-right">Éligible</th><th className="p-1 text-right">Exécution</th><th /></tr></thead>
              <tbody>{lignes.map((l, i) => { const e = ex.parLigne[i]; return <tr key={i}><td className="p-1"><input className="w-20 rounded border border-border bg-background px-2 py-1" value={l.code} onChange={(x) => setLignes(lignes.map((y, j) => (j === i ? { ...y, code: x.target.value } : y)))} /></td><td className="p-1"><input className="w-full rounded border border-border bg-background px-2 py-1" value={l.libelle} onChange={(x) => setLignes(lignes.map((y, j) => (j === i ? { ...y, libelle: x.target.value } : y)))} /></td><td className="p-1"><input type="number" className="w-32 rounded border border-border bg-background px-2 py-1 text-right" value={l.budget} onChange={(x) => setLignes(lignes.map((y, j) => (j === i ? { ...y, budget: Number(x.target.value) } : y)))} /></td><td className="p-1 text-right tabular-nums">{f(e?.engage ?? 0)}</td><td className="p-1 text-right tabular-nums">{f(e?.eligible ?? 0)}</td><td className="p-1 text-right">{e?.taux !== null && e?.taux !== undefined ? <Pastille ton={e.taux > 100 ? "rouge" : "gris"}>{e.taux} %</Pastille> : "—"}</td><td><button onClick={() => setLignes(lignes.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></td></tr>; })}</tbody>
            </table>
            <button onClick={() => setLignes([...lignes, { code: String(lignes.length + 1), libelle: "", budget: 0 }])} className="mt-1 inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter une ligne</button>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Dépenses présentées</p>
            <textarea className={`${champ} font-mono text-xs`} rows={3} value={import_} onChange={(e) => setImport(e.target.value)} placeholder="Coller : date ; pièce ; code ligne ; libellé ; fournisseur ; montant (une dépense par ligne)" />
            <div className="flex flex-wrap gap-2"><button onClick={() => { const l = lireDepenses(import_); setDep([...dep, ...l]); setImport(""); }} disabled={!import_.trim()} className="apix-btn-secondary rounded-lg px-3 py-1.5 text-sm">Importer</button><button onClick={() => setDep([...dep, depenseVide()])} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Plus className="h-4 w-4" />Saisir une dépense</button>
              <select className="rounded-lg border border-border bg-background px-2 py-1 text-sm" value={filtre} onChange={(e) => setFiltre(e.target.value)}><option value="">Toutes ({dep.length})</option>{Object.entries(STATUT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <details className="text-xs text-muted-foreground"><summary>Contrôles d&apos;éligibilité usuels</summary><ul className="ml-4 list-disc">{CONTROLES_ELIGIBILITE.map((c) => <li key={c}>{c}</li>)}</ul></details>
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full text-xs"><thead className="sticky top-0 bg-background text-left text-muted-foreground"><tr><th className="p-1">Date</th><th className="p-1">Pièce</th><th className="p-1">Ligne</th><th className="p-1">Libellé</th><th className="p-1 text-right">Montant</th><th className="p-1">Statut</th><th className="p-1">Motif</th><th /></tr></thead>
                <tbody>{visibles.map((x) => <tr key={x.id} className={ex.horsPeriode.includes(x.id) ? "bg-amber-50/60 dark:bg-amber-900/10" : ""}><td className="p-1"><input type="date" className="w-32 rounded border border-border bg-background px-1" value={/^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : ""} onChange={(e) => majD(x.id, { date: e.target.value })} title={x.date} /></td><td className="p-1"><input className="w-24 rounded border border-border bg-background px-1" value={x.piece} onChange={(e) => majD(x.id, { piece: e.target.value })} /></td><td className="p-1"><input className="w-14 rounded border border-border bg-background px-1" value={x.ligne} onChange={(e) => majD(x.id, { ligne: e.target.value })} /></td><td className="p-1"><input className="w-full rounded border border-border bg-background px-1" value={x.libelle} onChange={(e) => majD(x.id, { libelle: e.target.value })} /></td><td className="p-1"><input type="number" className="w-28 rounded border border-border bg-background px-1 text-right" value={x.montant} onChange={(e) => majD(x.id, { montant: Number(e.target.value) })} /></td><td className="p-1"><select className="rounded border border-border bg-background px-1" value={x.statut} onChange={(e) => majD(x.id, { statut: e.target.value as Depense["statut"] })}>{Object.entries(STATUT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></td><td className="p-1"><input className="w-40 rounded border border-border bg-background px-1" value={x.motif} onChange={(e) => majD(x.id, { motif: e.target.value })} /></td><td><button onClick={() => setDep(dep.filter((y) => y.id !== x.id))} aria-label="Retirer"><Trash2 className="h-3 w-3 text-muted-foreground" /></button></td></tr>)}</tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => enregistrer({ lignes, depenses: dep })} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer</button>
            <button onClick={() => setEtat(etatDepenses({ cabinet, client: p.client, bailleur: p.bailleur, intitule: p.intitule, reference: p.reference, devise: p.devise, execution: ex, ineligibles: dep.filter((x) => x.statut === "INELIGIBLE") }))} className="apix-btn-secondary rounded-lg px-4 py-2 text-sm">État des dépenses contrôlées</button>
          </div>
          {etat && <><textarea className={`${champ} font-mono text-xs`} rows={14} value={etat} onChange={(e) => setEtat(e.target.value)} /><button onClick={() => copier(etat)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Copy className="h-4 w-4" />Copier</button></>}
        </div>
      )}
    </div>
  );
}
