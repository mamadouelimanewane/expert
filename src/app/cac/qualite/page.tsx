"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Plus, Save, ShieldAlert, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Sources, Tuile } from "@/components/financement/ui";
import { CONCLUSIONS_EVALUATION, RISQUES_PROPOSES, type ActiviteSurveillance, type CleComposante, type Deficience, type EtatQualite, type RisqueQualite } from "@/lib/cac/qualite";
import { toast } from "@/lib/toast";

// Système de gestion de la qualité du cabinet (ISQM 1) et suivi des revues de qualité des missions (ISQM 2).

type Reponse = {
  annee: number; etat: EtatQualite; composantes: { cle: CleComposante; titre: string; objectifs: string[] }[];
  evaluation: { constats: { gravite: string; texte: string }[]; synthese: { risques: number; reponsesEnPlace: number; inspections: number; deficiencesOuvertes: number; graves: number } };
  revues: { dossierId: string; client: string; exercice: number; requise: string; reviseur: string; finRevue: string; bloquants: number }[];
  sources: { libelle: string; url: string }[]; peutModifier: boolean;
};
const uid = () => Math.random().toString(36).slice(2, 10);
const petit = "w-full rounded-md border border-border bg-background px-2 py-1 text-xs";

export default function QualitePage() {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [d, setD] = useState<Reponse | null>(null);
  const [e, setE] = useState<EtatQualite | null>(null);
  const [onglet, setOnglet] = useState<"COMPOSANTES" | "SURVEILLANCE" | "DEFICIENCES" | "EVALUATION" | "REVUES">("COMPOSANTES");
  const [modifie, setModifie] = useState(false);
  const charger = useCallback(() => { appel<Reponse>(`/api/cac/qualite?annee=${annee}`).then((x) => { setD(x); setE(x.etat); setModifie(false); }).catch((er) => toast.error(er.message)); }, [annee]);
  useEffect(() => { charger(); }, [charger]);
  const maj = (x: EtatQualite) => { setE(x); setModifie(true); };
  const enregistrer = async () => {
    if (!e) return;
    try { await appel("/api/cac/qualite", { method: "PUT", body: JSON.stringify({ annee, ...e }) }); toast.success("Système de gestion de la qualité enregistré."); charger(); }
    catch (er) { toast.error(er instanceof Error ? er.message : "Erreur"); }
  };
  const majRisques = (c: CleComposante, risques: RisqueQualite[]) => e && maj({ ...e, composantes: { ...e.composantes, [c]: { ...(e.composantes[c] ?? {}), risques } } });

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Commissariat aux comptes"
        titre="Gestion de la qualité du cabinet"
        description="Système de gestion de la qualité selon ISQM 1 : pour chacune des huit composantes, les risques qui menacent la qualité et les réponses du cabinet ; puis la surveillance, les déficiences et leur cause profonde, et l'évaluation annuelle. Le suivi des revues de qualité des missions (ISQM 2) est repris des dossiers annuels."
        actions={<select aria-label="Année" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={annee} onChange={(x) => setAnnee(Number(x.target.value))}>{[0, 1, 2].map((i) => new Date().getFullYear() - i).map((a) => <option key={a} value={a}>{a}</option>)}</select>}
      />
      {!d || !e ? <LoadingState label="Chargement…" /> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tuile libelle="Risques qualité documentés" valeur={d.evaluation.synthese.risques} aide={`${d.evaluation.synthese.reponsesEnPlace} réponse(s) en place`} />
            <Tuile libelle="Inspections de missions" valeur={d.evaluation.synthese.inspections} />
            <Tuile libelle="Déficiences ouvertes" valeur={d.evaluation.synthese.deficiencesOuvertes} aide={d.evaluation.synthese.graves ? `dont ${d.evaluation.synthese.graves} grave(s)` : undefined} />
            <Tuile libelle="Revues de qualité de missions" valeur={d.revues.length} aide={d.revues.some((r) => r.bloquants) ? "Certaines restent ouvertes" : undefined} />
          </div>
          {d.evaluation.constats.length > 0 && (
            <div className="apix-card mb-4 p-4"><ul className="space-y-1.5">{d.evaluation.constats.map((c, i) => <li key={i} className="flex gap-2 text-sm">{c.gravite === "BLOQUANT" ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /> : c.gravite === "ATTENTION" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />} {c.texte}</li>)}</ul></div>
          )}
          <div className="mb-4 flex flex-wrap gap-1 rounded-lg border border-border p-1 text-sm" role="tablist">
            {([["COMPOSANTES", "Composantes"], ["SURVEILLANCE", "Surveillance"], ["DEFICIENCES", "Déficiences"], ["EVALUATION", "Évaluation annuelle"], ["REVUES", "Revues de qualité des missions"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} className={`rounded-md px-3 py-1.5 ${onglet === k ? "bg-primary text-primary-foreground" : ""}`}>{l}</button>)}
          </div>
          <fieldset disabled={!d.peutModifier} className="space-y-4">
            {onglet === "COMPOSANTES" && d.composantes.map((c) => {
              const risques = e.composantes[c.cle]?.risques ?? [];
              return (
                <section key={c.cle} className="apix-card p-5">
                  <h2 className="font-semibold">{c.titre}</h2>
                  <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">{c.objectifs.map((o) => <li key={o}>{o}</li>)}</ul>
                  {c.cle === "GOUVERNANCE" && <label className="mt-3 block max-w-md text-sm font-medium">Responsable ultime du système de gestion de la qualité<input className={champ} value={e.composantes.GOUVERNANCE?.responsable ?? ""} onChange={(x) => maj({ ...e, composantes: { ...e.composantes, GOUVERNANCE: { ...(e.composantes.GOUVERNANCE ?? {}), responsable: x.target.value } } })} /></label>}
                  {risques.length > 0 && (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[760px] text-xs">
                        <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-2">Risque</th><th className="py-1 pr-2">Gravité</th><th className="py-1 pr-2">Réponse du cabinet</th><th className="py-1 pr-2">Responsable</th><th className="py-1 pr-2">État</th><th /></tr></thead>
                        <tbody>{risques.map((r, i) => {
                          const set = (p: Partial<RisqueQualite>) => majRisques(c.cle, risques.map((x, j) => (j === i ? { ...x, ...p } : x)));
                          return (
                            <tr key={r.id} className="align-top">
                              <td className="py-1 pr-2"><textarea aria-label="Risque" rows={2} className={petit} value={r.risque} onChange={(x) => set({ risque: x.target.value })} /></td>
                              <td className="py-1 pr-2"><select aria-label="Gravité" className={petit} value={r.gravite} onChange={(x) => set({ gravite: x.target.value as RisqueQualite["gravite"] })}><option value="FAIBLE">Faible</option><option value="MOYEN">Moyen</option><option value="ELEVE">Élevé</option></select></td>
                              <td className="py-1 pr-2"><textarea aria-label="Réponse" rows={2} className={petit} value={r.reponse} onChange={(x) => set({ reponse: x.target.value })} /></td>
                              <td className="py-1 pr-2"><input aria-label="Responsable" className={petit} value={r.responsable} onChange={(x) => set({ responsable: x.target.value })} /></td>
                              <td className="py-1 pr-2"><select aria-label="État" className={petit} value={r.etat} onChange={(x) => set({ etat: x.target.value as RisqueQualite["etat"] })}><option value="A_METTRE_EN_PLACE">À mettre en place</option><option value="EN_PLACE">En place</option><option value="A_REVOIR">À revoir</option></select></td>
                              <td className="py-1"><button type="button" aria-label="Retirer" className="p-1 text-muted-foreground hover:text-rose-600" onClick={() => majRisques(c.cle, risques.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></button></td>
                            </tr>
                          );
                        })}</tbody>
                      </table>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => majRisques(c.cle, [...risques, { id: uid(), risque: "", gravite: "MOYEN", reponse: "", responsable: "", etat: "A_METTRE_EN_PLACE" }])}><Plus className="h-3 w-3" /> Ajouter un risque</button>
                    {risques.length === 0 && RISQUES_PROPOSES[c.cle] && <button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => majRisques(c.cle, RISQUES_PROPOSES[c.cle]!.map((t) => ({ id: uid(), risque: t, gravite: "MOYEN" as const, reponse: "", responsable: "", etat: "A_METTRE_EN_PLACE" as const })))}>Partir des risques proposés</button>}
                  </div>
                </section>
              );
            })}
            {onglet === "SURVEILLANCE" && (
              <section className="apix-card space-y-3 p-5">
                <p className="text-sm text-muted-foreground">Inspections de missions terminées, revues continues et inspections externes (ordre, régulateur).</p>
                {e.surveillance.map((s, i) => {
                  const set = (p: Partial<ActiviteSurveillance>) => maj({ ...e, surveillance: e.surveillance.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                  return (
                    <div key={s.id} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[180px_1fr_140px_auto]">
                      <select aria-label="Type" className={petit} value={s.type} onChange={(x) => set({ type: x.target.value as ActiviteSurveillance["type"] })}><option value="INSPECTION_MISSION">Inspection de mission</option><option value="REVUE_CONTINUE">Revue continue</option><option value="INSPECTION_EXTERNE">Inspection externe</option></select>
                      <input aria-label="Objet" className={petit} placeholder="Mission ou domaine inspecté" value={s.objet} onChange={(x) => set({ objet: x.target.value })} />
                      <input aria-label="Date" type="date" className={petit} value={s.date} onChange={(x) => set({ date: x.target.value })} />
                      <button type="button" aria-label="Retirer" className="p-1 text-muted-foreground hover:text-rose-600" onClick={() => maj({ ...e, surveillance: e.surveillance.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" /></button>
                      <textarea aria-label="Constat" rows={2} className={`${petit} md:col-span-4`} placeholder="Constats" value={s.constat} onChange={(x) => set({ constat: x.target.value })} />
                    </div>
                  );
                })}
                <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => maj({ ...e, surveillance: [...e.surveillance, { id: uid(), type: "INSPECTION_MISSION", objet: "", date: "", constat: "" }] })}><Plus className="h-3 w-3" /> Ajouter une activité</button>
              </section>
            )}
            {onglet === "DEFICIENCES" && (
              <section className="apix-card space-y-3 p-5">
                <p className="text-sm text-muted-foreground">Chaque déficience est rattachée à une composante, avec sa cause profonde et sa mesure correctrice.</p>
                {e.deficiences.map((x, i) => {
                  const set = (p: Partial<Deficience>) => maj({ ...e, deficiences: e.deficiences.map((y, j) => (j === i ? { ...y, ...p } : y)) });
                  return (
                    <div key={x.id} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-4">
                      <select aria-label="Composante" className={petit} value={x.composante} onChange={(v) => set({ composante: v.target.value as CleComposante })}><option value="">Composante…</option>{d.composantes.map((c) => <option key={c.cle} value={c.cle}>{c.titre}</option>)}</select>
                      <select aria-label="Gravité" className={petit} value={x.gravite} onChange={(v) => set({ gravite: v.target.value as Deficience["gravite"] })}><option value="DEFICIENCE">Déficience</option><option value="GRAVE">Déficience grave</option><option value="GRAVE_GENERALISEE">Grave, à effet généralisé</option></select>
                      <input aria-label="Échéance" type="date" className={petit} value={x.echeance} onChange={(v) => set({ echeance: v.target.value })} />
                      <div className="flex gap-2"><select aria-label="Statut" className={petit} value={x.statut} onChange={(v) => set({ statut: v.target.value as Deficience["statut"] })}><option value="OUVERTE">Ouverte</option><option value="EN_COURS">En cours</option><option value="CORRIGEE">Corrigée</option></select><button type="button" aria-label="Retirer" className="p-1 text-muted-foreground hover:text-rose-600" onClick={() => maj({ ...e, deficiences: e.deficiences.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" /></button></div>
                      <textarea aria-label="Constat" rows={2} className={`${petit} md:col-span-2`} placeholder="Constat" value={x.constat} onChange={(v) => set({ constat: v.target.value })} />
                      <textarea aria-label="Cause profonde" rows={2} className={`${petit} md:col-span-2`} placeholder="Cause profonde" value={x.causeRacine} onChange={(v) => set({ causeRacine: v.target.value })} />
                      <textarea aria-label="Mesure correctrice" rows={2} className={`${petit} md:col-span-4`} placeholder="Mesure correctrice" value={x.mesure} onChange={(v) => set({ mesure: v.target.value })} />
                    </div>
                  );
                })}
                <button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => maj({ ...e, deficiences: [...e.deficiences, { id: uid(), composante: "", constat: "", causeRacine: "", gravite: "DEFICIENCE", mesure: "", echeance: "", statut: "OUVERTE" }] })}><Plus className="h-3 w-3" /> Ajouter une déficience</button>
              </section>
            )}
            {onglet === "EVALUATION" && (
              <section className="apix-card grid gap-3 p-5 md:grid-cols-2">
                <label className="text-sm font-medium md:col-span-2">Conclusion de l&apos;évaluation annuelle<select className={champ} value={e.evaluation.conclusion ?? ""} onChange={(x) => maj({ ...e, evaluation: { ...e.evaluation, conclusion: x.target.value } })}>{CONCLUSIONS_EVALUATION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                <label className="text-sm font-medium">Date<input type="date" className={champ} value={e.evaluation.date ?? ""} onChange={(x) => maj({ ...e, evaluation: { ...e.evaluation, date: x.target.value } })} /></label>
                <label className="text-sm font-medium">Évaluateur (responsable ultime)<input className={champ} value={e.evaluation.evaluateur ?? ""} onChange={(x) => maj({ ...e, evaluation: { ...e.evaluation, evaluateur: x.target.value } })} /></label>
                <label className="text-sm font-medium md:col-span-2">Commentaire<textarea className={champ} rows={4} value={e.evaluation.commentaire ?? ""} onChange={(x) => maj({ ...e, evaluation: { ...e.evaluation, commentaire: x.target.value } })} /></label>
              </section>
            )}
          </fieldset>
          {onglet === "REVUES" && (
            <section className="apix-card overflow-x-auto p-0">
              {d.revues.length === 0 ? <p className="p-5 text-sm text-muted-foreground">Aucune mission marquée comme soumise à une revue de qualité dans les dossiers annuels.</p> : (
                <table className="w-full min-w-[600px] text-sm">
                  <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Mission</th><th className="p-3">Motif</th><th className="p-3">Réviseur</th><th className="p-3">Terminée le</th><th className="p-3">État</th></tr></thead>
                  <tbody>{d.revues.map((r) => <tr key={r.dossierId} className="border-b border-border/60"><td className="p-3"><Link className="font-medium hover:underline" href={`/cac/dossiers/${r.dossierId}`}>{r.client} — {r.exercice}</Link></td><td className="p-3 text-xs">{r.requise === "COTEE" ? "Entité cotée" : "Critère du cabinet"}</td><td className="p-3">{r.reviseur || "—"}</td><td className="p-3 text-xs">{r.finRevue ? dateFr(r.finRevue) : "—"}</td><td className="p-3">{r.bloquants ? <Pastille ton="ambre">À terminer</Pastille> : <Pastille ton="vert">Terminée</Pastille>}</td></tr>)}</tbody>
                </table>
              )}
            </section>
          )}
          {d.peutModifier && onglet !== "REVUES" && <div className="sticky bottom-4 mt-4 flex justify-end"><button type="button" className="apix-btn inline-flex items-center gap-1.5 shadow-lg disabled:opacity-50" disabled={!modifie} onClick={enregistrer}><Save className="h-4 w-4" /> {modifie ? "Enregistrer" : "Enregistré"}</button></div>}
          {!d.peutModifier && <p className="mt-4 text-xs text-muted-foreground">Consultation seule : seuls les experts et administrateurs modifient le système de gestion de la qualité.</p>}
          <Sources sources={d.sources} />
        </>
      )}
    </div>
  );
}
