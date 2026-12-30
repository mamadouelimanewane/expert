"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, Tuile, Vide } from "@/components/financement/ui";
import type { Bareme, Cotisation, Options } from "@/lib/payroll/parametrable";
import { toast } from "@/lib/toast";

type Jeu = { id: string; pays: string; version: string; statut: string; valideLe: string | null; updatedAt: string };
type Liste = { integres: string[]; pays: { code: string; nom: string; zone: string }[]; parametres: Jeu[] };
type Detail = Jeu & { cotisations: Cotisation[]; bareme: Bareme; options: Options; sources: { libelle: string; url: string }[]; bloquants: string[] };
type Resultat = { grossSalary: number; taxableIncome: number; socialSecurity: number; taxes: number; netSalary: number; employerContributions: number; detail: { lignes: { libelle: string; base: number; salarial: number; patronal: number }[]; impotSurSalaire: number; parts: number } };

export default function ParametresPaysPage() {
  const [l, setL] = useState<Liste | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [n, setN] = useState({ pays: "", version: "" });
  const charger = useCallback(() => { appel<Liste>("/api/payroll/parametres").then(setL).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);
  const creer = async () => { try { const r = await appel<{ id: string }>("/api/payroll/parametres", { method: "POST", body: JSON.stringify(n) }); setChoisi(r.id); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  if (!l) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const nomPays = (c: string) => l.pays.find((p) => p.code === c)?.nom ?? c;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Paie" titre="Paramètres de paie par pays" description={`Le moteur intégré couvre ${l.integres.join(" et ")}. Pour les autres pays, saisissez les cotisations, le barème de l'impôt sur les salaires et leurs sources : une fois validés par un expert du cabinet, ils servent à calculer les bulletins des dossiers de ce pays. Aucun taux n'est fourni par défaut ; chaque modification repasse le jeu en brouillon.`} />
      <div className="apix-card mb-6 grid gap-3 p-4 md:grid-cols-[2fr_2fr_auto] md:items-end">
        <label className="block text-sm font-medium">Pays<select className={champ} value={n.pays} onChange={(e) => setN({ ...n, pays: e.target.value })}><option value="">Choisir…</option>{l.pays.map((p) => <option key={p.code} value={p.code}>{p.nom} ({p.zone})</option>)}</select></label>
        <label className="block text-sm font-medium">Version<input className={champ} value={n.version} onChange={(e) => setN({ ...n, version: e.target.value })} placeholder="Ex. barème 2027, loi de finances 2027" /></label>
        <button disabled={!n.pays || n.version.length < 2} onClick={creer} className="apix-btn rounded-lg px-4 py-2 text-sm">Créer</button>
      </div>
      {l.parametres.length === 0 ? <Vide>Aucun pays paramétré.</Vide> : (
        <div className="mb-6 flex flex-wrap gap-2">{l.parametres.map((p) => <button key={p.id} onClick={() => setChoisi(p.id)} className={`apix-card px-3 py-2 text-left text-sm ${choisi === p.id ? "border-primary" : ""}`}><span className="font-medium">{nomPays(p.pays)}</span> · {p.version} <Pastille ton={p.statut === "VALIDE" ? "vert" : "ambre"}>{p.statut === "VALIDE" ? `validé ${dateFr(p.valideLe)}` : "brouillon"}</Pastille></button>)}</div>
      )}
      {choisi && <Editeur key={choisi} id={choisi} apres={charger} />}
    </div>
  );
}

function Editeur({ id, apres }: { id: string; apres: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [sim, setSim] = useState({ baseSalary: 300000, absencesDays: 0, overtimeHours: 0, bonuses: 0, transportAllowance: 0, maritalStatus: "MARIE", childrenCount: 2 });
  const [res, setRes] = useState<Resultat | null>(null);
  const charger = useCallback(() => { appel<Detail>(`/api/payroll/parametres/${id}`).then(setD).catch((e) => toast.error(e.message)); }, [id]);
  useEffect(() => { charger(); }, [charger]);
  if (!d) return <LoadingState label="Chargement…" />;
  const maj = (x: Partial<Detail>) => setD({ ...d, ...x });
  const majC = (i: number, x: Partial<Cotisation>) => maj({ cotisations: d.cotisations.map((c, j) => (j === i ? { ...c, ...x } : c)) });
  const enregistrer = async () => { try { await appel(`/api/payroll/parametres/${id}`, { method: "PUT", body: JSON.stringify({ action: "modifier", version: d.version, cotisations: d.cotisations, bareme: d.bareme, options: d.options, sources: d.sources }) }); toast.success("Enregistré (brouillon)."); charger(); apres(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const valider = async () => { if (!window.confirm("Valider ces paramètres ? Ils serviront aux bulletins des dossiers de ce pays.")) return; try { await appel(`/api/payroll/parametres/${id}`, { method: "PUT", body: JSON.stringify({ action: "valider" }) }); toast.success("Paramètres validés."); charger(); apres(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const simuler = async () => { try { if (d.statut !== "VALIDE") await enregistrer(); const r = await appel<{ resultat: Resultat }>(`/api/payroll/parametres/${id}`, { method: "PUT", body: JSON.stringify({ action: "simuler", entree: sim }) }); setRes(r.resultat); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const n = (v: string) => Number(v.replace(",", ".")) || 0;
  return (
    <div className="space-y-4">
      <div className="apix-card space-y-2 p-4">
        <div className="flex flex-wrap items-center gap-2"><input className={`${champ} max-w-sm`} value={d.version} onChange={(e) => maj({ version: e.target.value })} />{d.statut === "VALIDE" ? <Pastille ton="vert"><CheckCircle2 className="mr-1 inline h-3 w-3" />Validé</Pastille> : <Pastille ton="ambre">Brouillon</Pastille>}</div>
        <p className="text-sm font-semibold">Cotisations et impôts sur salaires</p>
        <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Libellé</th><th className="p-1">Nature</th><th className="p-1">Assiette</th><th className="p-1">Plafond mensuel</th><th className="p-1">Taux salarial %</th><th className="p-1">Taux patronal %</th><th className="p-1">Déductible de l&apos;impôt</th><th /></tr></thead>
          <tbody>{d.cotisations.map((c, i) => <tr key={i}><td className="p-1"><input className="w-56 rounded border border-border bg-background px-1" value={c.libelle} onChange={(e) => majC(i, { libelle: e.target.value, code: c.code || `C${i + 1}` })} /></td><td className="p-1"><select className="rounded border border-border bg-background" value={c.nature} onChange={(e) => majC(i, { nature: e.target.value as Cotisation["nature"] })}><option value="SOCIAL">Cotisation sociale</option><option value="IMPOT">Impôt ou taxe</option></select></td><td className="p-1"><select className="rounded border border-border bg-background" value={c.assiette} onChange={(e) => majC(i, { assiette: e.target.value as Cotisation["assiette"] })}><option value="BRUT">Brut</option><option value="IMPOSABLE">Imposable</option></select></td><td className="p-1"><input className="w-28 rounded border border-border bg-background px-1" value={c.plafondMensuel ?? ""} placeholder="aucun" onChange={(e) => majC(i, { plafondMensuel: e.target.value ? n(e.target.value) : null })} /></td><td className="p-1"><input className="w-20 rounded border border-border bg-background px-1" value={c.tauxSalarial} onChange={(e) => majC(i, { tauxSalarial: n(e.target.value) })} /></td><td className="p-1"><input className="w-20 rounded border border-border bg-background px-1" value={c.tauxPatronal} onChange={(e) => majC(i, { tauxPatronal: n(e.target.value) })} /></td><td className="p-1"><input type="checkbox" checked={c.deductibleIR} onChange={(e) => majC(i, { deductibleIR: e.target.checked })} /></td><td><button onClick={() => maj({ cotisations: d.cotisations.filter((_, j) => j !== i) })} aria-label="Retirer"><Trash2 className="h-3 w-3" /></button></td></tr>)}</tbody></table></div>
        <button onClick={() => maj({ cotisations: [...d.cotisations, { code: `C${d.cotisations.length + 1}`, libelle: "", nature: "SOCIAL", assiette: "BRUT", plafondMensuel: null, tauxSalarial: 0, tauxPatronal: 0, deductibleIR: true }] })} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Cotisation</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="apix-card space-y-2 p-4 text-sm">
          <p className="font-semibold">Barème de l&apos;impôt sur les salaires</p>
          <label className="block">Barème exprimé<select className={champ} value={d.bareme.periode} onChange={(e) => maj({ bareme: { ...d.bareme, periode: e.target.value as Bareme["periode"] } })}><option value="ANNUEL">par an</option><option value="MENSUEL">par mois</option></select></label>
          {d.bareme.tranches.map((t, i) => <div key={i} className="flex items-center gap-2">jusqu&apos;à<input className="w-36 rounded border border-border bg-background px-1" value={t.jusqua ?? ""} placeholder="au-delà" onChange={(e) => maj({ bareme: { ...d.bareme, tranches: d.bareme.tranches.map((x, j) => (j === i ? { ...x, jusqua: e.target.value ? n(e.target.value) : null } : x)) } })} />taux %<input className="w-20 rounded border border-border bg-background px-1" value={t.taux} onChange={(e) => maj({ bareme: { ...d.bareme, tranches: d.bareme.tranches.map((x, j) => (j === i ? { ...x, taux: n(e.target.value) } : x)) } })} /><button onClick={() => maj({ bareme: { ...d.bareme, tranches: d.bareme.tranches.filter((_, j) => j !== i) } })} aria-label="Retirer"><Trash2 className="h-3 w-3" /></button></div>)}
          <button onClick={() => maj({ bareme: { ...d.bareme, tranches: [...d.bareme.tranches, { jusqua: null, taux: 0 }] } })} className="inline-flex items-center gap-1 text-primary"><Plus className="h-4 w-4" />Tranche</button>
          <label className="flex items-center gap-2"><input type="checkbox" checked={d.bareme.quotient.actif} onChange={(e) => maj({ bareme: { ...d.bareme, quotient: { ...d.bareme.quotient, actif: e.target.checked } } })} />Quotient familial (parts)</label>
          {d.bareme.quotient.actif && <div className="grid grid-cols-4 gap-2">{(["partBase", "partConjoint", "partEnfant", "partsMax"] as const).map((k) => <label key={k} className="block text-xs">{{ partBase: "Base", partConjoint: "Conjoint", partEnfant: "Par enfant", partsMax: "Maximum" }[k]}<input className={champ} value={d.bareme.quotient[k]} onChange={(e) => maj({ bareme: { ...d.bareme, quotient: { ...d.bareme.quotient, [k]: n(e.target.value) } } })} /></label>)}</div>}
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs">Abattement forfaitaire %<input className={champ} value={d.options.abattementPct} onChange={(e) => maj({ options: { ...d.options, abattementPct: n(e.target.value) } })} /></label>
            <label className="block text-xs">Plafond mensuel de l&apos;abattement<input className={champ} value={d.options.abattementPlafondMensuel ?? ""} placeholder="aucun" onChange={(e) => maj({ options: { ...d.options, abattementPlafondMensuel: e.target.value ? n(e.target.value) : null } })} /></label>
            <label className="block text-xs">Transport exonéré par mois<input className={champ} value={d.options.transportExonereMensuel} onChange={(e) => maj({ options: { ...d.options, transportExonereMensuel: n(e.target.value) } })} /></label>
            <label className="block text-xs">Majoration heures sup. %<input className={champ} value={d.options.majorationHeuresSupPct} onChange={(e) => maj({ options: { ...d.options, majorationHeuresSupPct: n(e.target.value) } })} /></label>
          </div>
        </div>
        <div className="apix-card space-y-2 p-4 text-sm">
          <p className="font-semibold">Sources (obligatoires pour valider)</p>
          {d.sources.map((s, i) => <div key={i} className="flex gap-2"><input className={champ} value={s.libelle} placeholder="Texte, article, barème officiel" onChange={(e) => maj({ sources: d.sources.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)) })} /><input className={champ} value={s.url} placeholder="Lien" onChange={(e) => maj({ sources: d.sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} /></div>)}
          <button onClick={() => maj({ sources: [...d.sources, { libelle: "", url: "" }] })} className="inline-flex items-center gap-1 text-primary"><Plus className="h-4 w-4" />Source</button>
          <p className="pt-2 font-semibold">Bulletin d&apos;essai</p>
          <div className="grid grid-cols-3 gap-2"><label className="block text-xs">Salaire de base<input className={champ} value={sim.baseSalary} onChange={(e) => setSim({ ...sim, baseSalary: n(e.target.value) })} /></label><label className="block text-xs">Primes<input className={champ} value={sim.bonuses} onChange={(e) => setSim({ ...sim, bonuses: n(e.target.value) })} /></label><label className="block text-xs">Enfants<input className={champ} value={sim.childrenCount} onChange={(e) => setSim({ ...sim, childrenCount: Math.round(n(e.target.value)) })} /></label></div>
          <button onClick={simuler} className="apix-btn-secondary rounded-lg px-3 py-1.5">Calculer</button>
          {res && <div className="grid grid-cols-2 gap-2"><Tuile libelle="Brut" valeur={fcfa(res.grossSalary)} /><Tuile libelle="Net" valeur={fcfa(res.netSalary)} /><Tuile libelle="Cotisations salariales" valeur={fcfa(res.socialSecurity)} /><Tuile libelle="Impôts" valeur={fcfa(res.taxes)} aide={`dont impôt sur salaire ${fcfa(res.detail.impotSurSalaire)} · ${res.detail.parts} part(s)`} /><Tuile libelle="Charges patronales" valeur={fcfa(res.employerContributions)} /><Tuile libelle="Imposable" valeur={fcfa(res.taxableIncome)} /></div>}
        </div>
      </div>
      {d.bloquants.length > 0 && <div className="text-sm text-amber-700 dark:text-amber-300">{d.bloquants.map((b, i) => <p key={i}>• {b}</p>)}</div>}
      <div className="flex gap-2"><button onClick={enregistrer} className="apix-btn-secondary rounded-lg px-4 py-2 text-sm">Enregistrer</button><button disabled={d.statut === "VALIDE"} onClick={valider} className="apix-btn rounded-lg px-4 py-2 text-sm">Valider (expert)</button></div>
    </div>
  );
}
