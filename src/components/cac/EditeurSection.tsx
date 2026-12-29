"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2, Wand2 } from "lucide-react";
import { champ } from "@/components/financement/ui";
import type { Champ, Colonne, ConfigSection, ValeurSection } from "@/lib/cac/dossier-config";

// Éditeur d'une section du dossier annuel, construit à partir de sa configuration.

function Saisie({ c, valeur, onChange, compact }: { c: Champ; valeur: string; onChange: (v: string) => void; compact?: boolean }) {
  const cls = compact ? "w-full rounded-md border border-border bg-background px-2 py-1 text-xs" : champ;
  if (c.type === "choix") return <select aria-label={c.libelle} className={cls} value={valeur} onChange={(e) => onChange(e.target.value)}>{(c.options ?? []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  if (c.type === "long") return <textarea aria-label={c.libelle} className={cls} rows={compact ? 2 : 3} value={valeur} onChange={(e) => onChange(e.target.value)} />;
  return <input aria-label={c.libelle} className={cls} type={c.type === "date" ? "date" : "text"} inputMode={c.type === "nombre" ? "decimal" : undefined} value={valeur} onChange={(e) => onChange(e.target.value)} />;
}

function Tableau({ titre, colonnes, lignes, onChange, modele, propositions, libelleProposition }: { titre: string; colonnes: Colonne[]; lignes: Record<string, string>[]; onChange: (l: Record<string, string>[]) => void; modele?: Record<string, string>[]; propositions?: Record<string, string>[]; libelleProposition?: string }) {
  const largeur = (c: Colonne) => (c.largeur === "long" ? "min-w-[220px]" : c.largeur === "moyen" ? "min-w-[150px]" : "min-w-[110px]");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{titre}</p>
        <div className="flex flex-wrap gap-2">
          {propositions && propositions.length > 0 && <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => { const cle = colonnes[0]?.cle ?? ""; const deja = new Set(lignes.map((l) => l[cle])); onChange([...lignes, ...propositions.filter((p) => !deja.has(p[cle]))]); }}><Wand2 className="h-3 w-3" /> {libelleProposition ?? "Reprendre les propositions"} ({propositions.length})</button>}
          {modele && lignes.length === 0 && <button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => onChange(modele.map((m) => ({ ...m })))}>Partir de la trame</button>}
          <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => onChange([...lignes, {}])}><Plus className="h-3 w-3" /> Ajouter une ligne</button>
        </div>
      </div>
      {lignes.length === 0 ? <p className="text-xs text-muted-foreground">Aucune ligne.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground"><tr>{colonnes.map((c) => <th key={c.cle} className={`py-1 pr-2 font-medium ${largeur(c)}`}>{c.libelle}</th>)}<th /></tr></thead>
            <tbody>{lignes.map((l, i) => (
              <tr key={i} className="align-top">
                {colonnes.map((c) => <td key={c.cle} className="py-1 pr-2"><Saisie compact c={c} valeur={l[c.cle] ?? ""} onChange={(v) => onChange(lignes.map((x, j) => (j === i ? { ...x, [c.cle]: v } : x)))} /></td>)}
                <td className="py-1"><button type="button" aria-label="Retirer la ligne" className="p-1 text-muted-foreground hover:text-rose-600" onClick={() => onChange(lignes.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function EditeurSection({ config, valeur, onSave, propositions, verrou }: { config: ConfigSection; valeur: ValeurSection | undefined; onSave: (v: ValeurSection) => Promise<void>; propositions?: Record<string, string>[]; verrou?: boolean }) {
  const [v, setV] = useState<ValeurSection>(valeur ?? {});
  const [modifie, setModifie] = useState(false);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { setV(valeur ?? {}); setModifie(false); }, [valeur, config.cle]);
  const maj = (x: ValeurSection) => { setV(x); setModifie(true); };
  const enregistrer = async () => { setOccupe(true); try { await onSave(v); setModifie(false); } finally { setOccupe(false); } };
  const premierEtat = config.etats?.[0]?.[0] ?? "";

  return (
    <fieldset disabled={verrou} className="space-y-5">
      {(config.groupes ?? []).map((g) => (
        <div key={g.titre} className="space-y-2">
          <p className="text-sm font-semibold">{g.titre}</p>
          <ul className="space-y-2">{g.points.map((p) => {
            const e = v.etats?.[p.cle];
            return (
              <li key={p.cle} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[1fr_auto]">
                <div><p className="text-sm">{p.libelle}</p>{p.aide && <p className="text-xs text-muted-foreground">{p.aide}</p>}
                  <input aria-label={`Note : ${p.libelle}`} className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 text-xs" placeholder="Note, référence de la feuille de travail" value={e?.note ?? ""} onChange={(ev) => maj({ ...v, etats: { ...(v.etats ?? {}), [p.cle]: { etat: e?.etat ?? premierEtat, note: ev.target.value } } })} />
                </div>
                <select aria-label={p.libelle} className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={e?.etat ?? premierEtat} onChange={(ev) => maj({ ...v, etats: { ...(v.etats ?? {}), [p.cle]: { etat: ev.target.value, note: e?.note } } })}>
                  {(config.etats ?? []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </li>
            );
          })}</ul>
        </div>
      ))}
      {(config.champs ?? []).length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {config.champs!.map((c) => <label key={c.cle} className={`text-sm font-medium ${c.type === "long" ? "md:col-span-2" : ""}`}>{c.libelle}<Saisie c={c} valeur={v.champs?.[c.cle] ?? ""} onChange={(x) => maj({ ...v, champs: { ...(v.champs ?? {}), [c.cle]: x } })} />{c.aide && <span className="mt-1 block text-xs font-normal text-muted-foreground">{c.aide}</span>}</label>)}
        </div>
      )}
      {config.lignes && <Tableau titre={config.lignes.titre} colonnes={config.lignes.colonnes} lignes={v.lignes ?? []} modele={config.lignes.modele} propositions={propositions} libelleProposition="Reprendre depuis la balance" onChange={(l) => maj({ ...v, lignes: l })} />}
      {config.lignesSecondaires && <Tableau titre={config.lignesSecondaires.titre} colonnes={config.lignesSecondaires.colonnes} lignes={v.secondaires?.[config.lignesSecondaires.cle] ?? []} onChange={(l) => maj({ ...v, secondaires: { ...(v.secondaires ?? {}), [config.lignesSecondaires!.cle]: l } })} />}
      {!verrou && (
        <div className="sticky bottom-4 flex justify-end">
          <button type="button" onClick={enregistrer} disabled={!modifie || occupe} className="apix-btn inline-flex items-center gap-1.5 shadow-lg disabled:opacity-50"><Save className="h-4 w-4" /> {occupe ? "Enregistrement…" : modifie ? "Enregistrer la section" : "Enregistré"}</button>
        </div>
      )}
    </fieldset>
  );
}
