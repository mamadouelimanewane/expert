"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock, Plus, Trash2, Unlock } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, Tuile, Vide } from "@/components/financement/ui";
import { ASSERTIONS, BASES, CYCLES, NIVEAUX, NIVEAUX_SIGNATURE, PHASES, REPONSE, type Anomalie, type Base, type Niveau, type RisqueCycle, type Seuils, type Signature } from "@/lib/audit/methode";
import { toast } from "@/lib/toast";

type Mission = { id: string; titre: string; client: string; echeance: string | null };
type Feuille = { cycle: string; libelle: string; total: { n: number; n1: number; ajustement: number; nAjuste: number }; significatif: boolean; variationAExpliquer: string[]; lignes: { compte: string; n: number; n1: number; variation: number; variationPct: number | null; ajustement: number; nAjuste: number }[] };
type Etat = {
  mission: { id: string; titre: string; client: string }; exercice: number; balanceDisponible: boolean; agregats: Record<Base, number> & { resultatSigne: number };
  seuilsSaisis: Seuils | null; seuils: { global: number; planification: number; insignifiant: number; alertes: string[] } | null;
  risques: (RisqueCycle & { niveau: Niveau })[]; anomalies: Anomalie[];
  synthese: { retenues: number; ignorees: number; nonCorrigees: number; cumul: number; absolu: number; appreciation: string; parCycle: { libelle: string; montant: number }[] } | null;
  feuilles: Feuille[]; budget: Record<string, Record<string, number>>; suiviBudget: { lignes: { niveau: string; libelle: string; prevu: number; reel: number; consommation: number }[]; prevu: number; reel: number; consommation: number; alerte: string | null };
  conclusion: { texte?: string; opinion?: string } | null; signatures: Signature[]; verrouilleLe: string | null;
  revue: { commentairesOuverts: number; sectionsNonRevues: number; echantillonsNonRevus: number; sections: number };
  bloquants: Record<Signature["niveau"], string[]>;
};
const ONGLETS = [["seuils", "1. Seuils"], ["risques", "2. Risques et programme"], ["feuilles", "3. Feuilles maîtresses"], ["anomalies", "4. Anomalies et conclusion"], ["budget", "Budget d'heures"], ["revue", "Revue et signatures"]] as const;
const TON_NIVEAU = { FAIBLE: "vert", MOYEN: "ambre", ELEVE: "rouge" } as const;
const OPINIONS: Record<string, string> = { "": "À déterminer", SANS_RESERVE: "Certification sans réserve", AVEC_RESERVE: "Certification avec réserve", DEFAVORABLE: "Refus de certifier (opinion défavorable)", IMPOSSIBILITE: "Impossibilité de certifier" };
const nouvelId = () => Math.random().toString(36).slice(2, 10);

export default function MethodeAuditPage() {
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [missionId, setMissionId] = useState("");
  const [exercice, setExercice] = useState<number | null>(null);
  const [e, setE] = useState<Etat | null>(null);
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number][0]>("seuils");
  const [seuils, setSeuils] = useState<Seuils>({ base: "RESULTAT", montantBase: 0, pourcentage: 5, pctPlanification: 75, pctInsignifiant: 5, justification: "" });
  const [risques, setRisques] = useState<RisqueCycle[]>([]);
  const [anomalies, setAnomalies] = useState<Anomalie[]>([]);
  const [budget, setBudget] = useState<Record<string, Record<string, number>>>({});
  const [conclusion, setConclusion] = useState({ texte: "", opinion: "" });
  const [motif, setMotif] = useState("");

  useEffect(() => { appel<{ missions: Mission[] }>("/api/audit/methode").then((r) => { setMissions(r.missions); if (r.missions[0]) setMissionId(r.missions[0].id); }).catch((x) => toast.error(x.message)); }, []);
  const charger = useCallback(() => {
    if (!missionId) return;
    appel<Etat>(`/api/audit/methode?missionId=${missionId}${exercice ? `&exercice=${exercice}` : ""}`).then((r) => {
      setE(r);
      setSeuils(r.seuilsSaisis ?? { base: "RESULTAT", montantBase: r.agregats.RESULTAT, pourcentage: 5, pctPlanification: 75, pctInsignifiant: 5, justification: "" });
      setRisques(r.risques.length ? r.risques.map(({ niveau: _n, ...x }) => x) : CYCLES.filter((c) => r.feuilles.some((f) => f.cycle === c.cle && f.significatif)).map((c) => ({ cycle: c.cle, risqueInherent: "MOYEN", risqueControle: "MOYEN", assertions: [], risqueImportant: c.cle === "VENTES", commentaire: c.cle === "VENTES" ? "Risque de fraude présumé sur la comptabilisation des produits (ISA 240 §26), à confirmer ou écarter." : "" })));
      setAnomalies(r.anomalies); setBudget(r.budget ?? {}); setConclusion({ texte: r.conclusion?.texte ?? "", opinion: r.conclusion?.opinion ?? "" });
    }).catch((x) => toast.error(x.message));
  }, [missionId, exercice]);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async (data: object, message = "Enregistré.") => {
    try { await appel("/api/audit/methode", { method: "PUT", body: JSON.stringify({ missionId, exercice: e?.exercice, ...data }) }); toast.success(message); charger(); } catch (x) { toast.error(x instanceof Error ? x.message : "Erreur"); }
  };
  const generer = async () => {
    try { await enregistrer({ risques }, "Risques enregistrés."); const r = await appel<{ ajoutees: number }>("/api/audit/methode/programme", { method: "POST", body: JSON.stringify({ missionId }) }); toast.success(`${r.ajoutees} diligence(s) ajoutée(s) au dossier de travail.`); } catch (x) { toast.error(x instanceof Error ? x.message : "Erreur"); }
  };
  const signer = async (niveau: Signature["niveau"]) => {
    if (niveau === "SIGNATURE" && !window.confirm("Signer le dossier ? Il sera verrouillé : plus aucune modification sans déverrouillage motivé par un administrateur.")) return;
    try { await appel("/api/audit/methode/signer", { method: "POST", body: JSON.stringify({ action: "signer", missionId, niveau }) }); toast.success("Signature enregistrée."); charger(); } catch (x) { toast.error(x instanceof Error ? x.message : "Erreur"); }
  };
  const deverrouiller = async () => {
    try { await appel("/api/audit/methode/signer", { method: "POST", body: JSON.stringify({ action: "deverrouiller", missionId, motif }) }); toast.success("Dossier déverrouillé ; le motif est tracé."); setMotif(""); charger(); } catch (x) { toast.error(x instanceof Error ? x.message : "Erreur"); }
  };

  if (!missions) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const verrou = Boolean(e?.verrouilleLe);
  const calc = (() => { const g = Math.round((seuils.montantBase * seuils.pourcentage) / 100); return { g, p: Math.round((g * seuils.pctPlanification) / 100), i: Math.round((g * seuils.pctInsignifiant) / 100) }; })();

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Méthode d'audit reliée" description="Du seuil de signification à la conclusion : les seuils (ISA 320) pilotent l'évaluation des risques par cycle et assertion (ISA 315), qui génère le programme de travail (ISA 330) ; les anomalies relevées sont confrontées aux seuils (ISA 450) avant la conclusion. Les repères proposés ne remplacent pas le jugement de l'auditeur." actions={<><Link href="/audit/echantillonnage" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Échantillonnage</Link><Link href="/audit/dossier-travail" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Dossier de travail</Link></>} />
      {missions.length === 0 ? <Vide>Aucune mission d&apos;audit. Créez une mission de type « Audit » pour ouvrir la méthode.</Vide> : (
        <>
          <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr]">
            <label className="block text-sm font-medium">Mission<select className={champ} value={missionId} onChange={(x) => { setMissionId(x.target.value); setExercice(null); }}>{missions.map((m) => <option key={m.id} value={m.id}>{m.titre} — {m.client}</option>)}</select></label>
            <label className="block text-sm font-medium">Exercice audité<input type="number" className={champ} value={exercice ?? e?.exercice ?? ""} onChange={(x) => setExercice(Number(x.target.value) || null)} /></label>
          </div>
          {!e ? <LoadingState label="Chargement de la mission…" /> : (
            <>
              {verrou && <p className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200"><Lock className="h-4 w-4" />Dossier signé le {dateFr(e.verrouilleLe)} et verrouillé.</p>}
              {!e.balanceDisponible && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">Aucune écriture validée pour {e.exercice} dans ce dossier : les bases et feuilles maîtresses sont vides. Saisissez les montants à la main ou changez d&apos;exercice.</p>}
              <nav className="mb-4 flex gap-1 overflow-x-auto">{ONGLETS.map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${onglet === k ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{l}</button>)}</nav>

              {onglet === "seuils" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="apix-card space-y-3 p-5">
                    <label className="block text-sm font-medium">Base de calcul<select className={champ} disabled={verrou} value={seuils.base} onChange={(x) => { const b = x.target.value as Base; setSeuils({ ...seuils, base: b, montantBase: e.agregats[b], pourcentage: BASES[b].min === 3 ? 5 : BASES[b].min }); }}>{(Object.keys(BASES) as Base[]).map((b) => <option key={b} value={b}>{BASES[b].libelle} — {fcfa(e.agregats[b])} (repère {BASES[b].repere})</option>)}</select></label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-sm font-medium">Montant de la base<input type="number" className={champ} disabled={verrou} value={seuils.montantBase} onChange={(x) => setSeuils({ ...seuils, montantBase: Number(x.target.value) })} /></label>
                      <label className="block text-sm font-medium">Pourcentage (%)<input type="number" step="0.1" className={champ} disabled={verrou} value={seuils.pourcentage} onChange={(x) => setSeuils({ ...seuils, pourcentage: Number(x.target.value) })} /></label>
                      <label className="block text-sm font-medium">Planification (% du seuil)<input type="number" className={champ} disabled={verrou} value={seuils.pctPlanification} onChange={(x) => setSeuils({ ...seuils, pctPlanification: Number(x.target.value) })} /></label>
                      <label className="block text-sm font-medium">Anomalies insignifiantes (%)<input type="number" className={champ} disabled={verrou} value={seuils.pctInsignifiant} onChange={(x) => setSeuils({ ...seuils, pctInsignifiant: Number(x.target.value) })} /></label>
                    </div>
                    <label className="block text-sm font-medium">Justification<textarea className={champ} rows={3} disabled={verrou} value={seuils.justification} onChange={(x) => setSeuils({ ...seuils, justification: x.target.value })} placeholder="Pourquoi cette base et ce pourcentage (utilisateurs des comptes, stabilité du résultat, risques)…" /></label>
                    {!verrou && <button onClick={() => enregistrer({ seuils })} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer les seuils</button>}
                    {e.seuils?.alertes.map((a, i) => <p key={i} className="text-xs text-amber-700 dark:text-amber-300">{a}</p>)}
                  </div>
                  <div className="space-y-3">
                    <Tuile libelle="Seuil de signification global" valeur={fcfa(calc.g)} />
                    <Tuile libelle="Seuil de planification (anomalies tolérables)" valeur={fcfa(calc.p)} aide="Sert de seuil de significativité par cycle et d'anomalie tolérable en échantillonnage." />
                    <Tuile libelle="Seuil des anomalies manifestement insignifiantes" valeur={fcfa(calc.i)} aide="En dessous, les anomalies ne sont pas cumulées (ISA 450 §5)." />
                  </div>
                </div>
              )}

              {onglet === "risques" && (
                <div className="space-y-3">
                  {risques.map((r, i) => {
                    const maj = (p: Partial<RisqueCycle>) => setRisques(risques.map((x, j) => (j === i ? { ...x, ...p } : x)));
                    const niv = (() => { const N = { FAIBLE: 1, MOYEN: 2, ELEVE: 3 }; if (r.risqueImportant) return "ELEVE"; const p = N[r.risqueInherent] * N[r.risqueControle]; return p >= 6 ? "ELEVE" : p >= 3 ? "MOYEN" : "FAIBLE"; })() as Niveau;
                    const f = e.feuilles.find((x) => x.cycle === r.cycle);
                    return (
                      <div key={i} className="apix-card p-4">
                        <div className="grid gap-2 md:grid-cols-[2fr_1fr_1fr_auto_auto] md:items-end">
                          <label className="block text-sm font-medium">Cycle<select className={champ} disabled={verrou} value={r.cycle} onChange={(x) => maj({ cycle: x.target.value as RisqueCycle["cycle"] })}>{CYCLES.map((c) => <option key={c.cle} value={c.cle}>{c.libelle}</option>)}</select></label>
                          <label className="block text-sm font-medium">Risque inhérent<select className={champ} disabled={verrou} value={r.risqueInherent} onChange={(x) => maj({ risqueInherent: x.target.value as Niveau })}><option value="FAIBLE">Faible</option><option value="MOYEN">Moyen</option><option value="ELEVE">Élevé</option></select></label>
                          <label className="block text-sm font-medium">Risque lié au contrôle<select className={champ} disabled={verrou} value={r.risqueControle} onChange={(x) => maj({ risqueControle: x.target.value as Niveau })}><option value="FAIBLE">Faible</option><option value="MOYEN">Moyen</option><option value="ELEVE">Élevé</option></select></label>
                          <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" disabled={verrou} checked={r.risqueImportant} onChange={(x) => maj({ risqueImportant: x.target.checked })} />Risque important</label>
                          {!verrou && <button onClick={() => setRisques(risques.filter((_, j) => j !== i))} className="pb-2" aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">{(Object.keys(ASSERTIONS) as (keyof typeof ASSERTIONS)[]).map((a) => <label key={a} className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs"><input type="checkbox" disabled={verrou} checked={r.assertions.includes(a)} onChange={(x) => maj({ assertions: x.target.checked ? [...r.assertions, a] : r.assertions.filter((y) => y !== a) })} />{ASSERTIONS[a]}</label>)}</div>
                        <input className={`${champ} mt-2`} disabled={verrou} value={r.commentaire} onChange={(x) => maj({ commentaire: x.target.value })} placeholder="Facteurs de risque identifiés" />
                        <p className="mt-2 text-xs text-muted-foreground"><Pastille ton={TON_NIVEAU[niv]}>Risque {niv.toLowerCase()}</Pastille> {REPONSE[niv]}{f ? ` Solde N : ${fcfa(f.total.n)}.` : ""}</p>
                      </div>
                    );
                  })}
                  {!verrou && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setRisques([...risques, { cycle: "TRESORERIE", risqueInherent: "MOYEN", risqueControle: "MOYEN", assertions: [], risqueImportant: false, commentaire: "" }])} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Plus className="h-4 w-4" />Ajouter un cycle</button>
                      <button onClick={() => enregistrer({ risques })} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Enregistrer</button>
                      <button onClick={generer} className="apix-btn rounded-lg px-3 py-2 text-sm">Générer le programme de travail</button>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Les cycles significatifs (solde au-delà du seuil de planification) sont proposés d&apos;office. Le programme s&apos;ajoute aux sections du dossier de travail, sans rien supprimer.</p>
                </div>
              )}

              {onglet === "feuilles" && (
                e.feuilles.length === 0 ? <Vide>Pas de balance pour cet exercice.</Vide> : (
                  <div className="apix-card overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Compte</th><th className="p-2 text-right">N-1</th><th className="p-2 text-right">N</th><th className="p-2 text-right">Variation</th><th className="p-2 text-right">Ajustements proposés</th><th className="p-2 text-right">N ajusté</th></tr></thead>
                      <tbody>
                        {e.feuilles.map((f) => (
                          <Fragment key={f.cycle}>
                            <tr className="border-t border-border bg-muted/40 font-semibold"><td className="p-2">{f.libelle} {f.significatif && <Pastille ton="bleu">significatif</Pastille>}</td><td className="p-2 text-right tabular-nums">{fcfa(f.total.n1)}</td><td className="p-2 text-right tabular-nums">{fcfa(f.total.n)}</td><td className="p-2 text-right tabular-nums">{fcfa(f.total.n - f.total.n1)}</td><td className="p-2 text-right tabular-nums">{f.total.ajustement ? fcfa(f.total.ajustement) : "—"}</td><td className="p-2 text-right tabular-nums">{fcfa(f.total.nAjuste)}</td></tr>
                            {f.lignes.map((l) => <tr key={l.compte} className={f.variationAExpliquer.includes(l.compte) ? "bg-amber-50/60 dark:bg-amber-900/10" : ""}><td className="p-2 pl-6 font-mono text-xs">{l.compte}</td><td className="p-2 text-right tabular-nums">{fcfa(l.n1)}</td><td className="p-2 text-right tabular-nums">{fcfa(l.n)}</td><td className="p-2 text-right tabular-nums">{fcfa(l.variation)}{l.variationPct !== null ? ` (${l.variationPct} %)` : ""}</td><td className="p-2 text-right tabular-nums">{l.ajustement ? fcfa(l.ajustement) : ""}</td><td className="p-2 text-right tabular-nums">{fcfa(l.nAjuste)}</td></tr>)}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                    <p className="p-3 text-xs text-muted-foreground">Soldes débiteurs positifs, créditeurs négatifs. Les lignes surlignées ont une variation supérieure au seuil de planification : à expliquer.</p>
                  </div>
                )
              )}

              {onglet === "anomalies" && (
                <div className="space-y-4">
                  {e.synthese && <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Tuile libelle="Anomalies retenues" valeur={e.synthese.retenues} aide={`${e.synthese.ignorees} sous le seuil d'insignifiance`} /><Tuile libelle="Non corrigées" valeur={e.synthese.nonCorrigees} /><Tuile libelle="Effet net sur le résultat" valeur={fcfa(e.synthese.cumul)} /><Tuile libelle="Cumul en valeur absolue" valeur={fcfa(e.synthese.absolu)} aide={e.seuils ? `Seuil global ${fcfa(e.seuils.global)}` : undefined} /></div>}
                  {e.synthese && <p className="apix-card p-3 text-sm">{e.synthese.appreciation}</p>}
                  {!e.seuils && <p className="text-sm text-amber-700 dark:text-amber-300">Fixez d&apos;abord les seuils pour apprécier les anomalies.</p>}
                  {anomalies.map((a, i) => {
                    const maj = (p: Partial<Anomalie>) => setAnomalies(anomalies.map((x, j) => (j === i ? { ...x, ...p } : x)));
                    return (
                      <div key={a.id} className="apix-card space-y-2 p-4">
                        <div className="grid gap-2 md:grid-cols-[1fr_3fr_1fr_1fr_auto_auto] md:items-end">
                          <select className={champ} disabled={verrou} value={a.cycle} onChange={(x) => maj({ cycle: x.target.value as Anomalie["cycle"] })}>{CYCLES.map((c) => <option key={c.cle} value={c.cle}>{c.libelle}</option>)}</select>
                          <input className={champ} disabled={verrou} value={a.libelle} onChange={(x) => maj({ libelle: x.target.value })} placeholder="Nature de l'anomalie" />
                          <input type="number" className={champ} disabled={verrou} value={a.montant} onChange={(x) => maj({ montant: Number(x.target.value) })} title="Effet sur le résultat (négatif = surévaluation du résultat)" />
                          <select className={champ} disabled={verrou} value={a.type} onChange={(x) => maj({ type: x.target.value as Anomalie["type"] })}><option value="FACTUELLE">Factuelle</option><option value="JUGEMENT">De jugement</option><option value="EXTRAPOLEE">Extrapolée</option></select>
                          <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" disabled={verrou} checked={a.corrigee} onChange={(x) => maj({ corrigee: x.target.checked })} />Corrigée</label>
                          {!verrou && <button onClick={() => setAnomalies(anomalies.filter((_, j) => j !== i))} className="pb-2" aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
                        </div>
                        <div className="space-y-1 pl-2 text-xs">
                          {a.ajustement.map((l, k) => <div key={k} className="flex gap-2"><input className="w-28 rounded border border-border bg-background px-2 py-1 font-mono" disabled={verrou} value={l.compte} placeholder="Compte" onChange={(x) => maj({ ajustement: a.ajustement.map((y, m) => (m === k ? { ...y, compte: x.target.value } : y)) })} /><input type="number" className="w-32 rounded border border-border bg-background px-2 py-1" disabled={verrou} value={l.debit} placeholder="Débit" onChange={(x) => maj({ ajustement: a.ajustement.map((y, m) => (m === k ? { ...y, debit: Number(x.target.value) } : y)) })} /><input type="number" className="w-32 rounded border border-border bg-background px-2 py-1" disabled={verrou} value={l.credit} placeholder="Crédit" onChange={(x) => maj({ ajustement: a.ajustement.map((y, m) => (m === k ? { ...y, credit: Number(x.target.value) } : y)) })} /></div>)}
                          {!verrou && <button onClick={() => maj({ ajustement: [...a.ajustement, { compte: "", debit: 0, credit: 0 }] })} className="text-primary">+ ligne d&apos;ajustement proposé</button>}
                        </div>
                      </div>
                    );
                  })}
                  {!verrou && <div className="flex gap-2"><button onClick={() => setAnomalies([...anomalies, { id: nouvelId(), cycle: "VENTES", libelle: "", montant: 0, type: "FACTUELLE", corrigee: false, ajustement: [] }])} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Plus className="h-4 w-4" />Ajouter une anomalie</button><button onClick={() => enregistrer({ anomalies: anomalies.map((a) => ({ ...a, ajustement: a.ajustement.filter((l) => l.compte) })) })} className="apix-btn rounded-lg px-3 py-2 text-sm">Enregistrer les anomalies</button></div>}
                  <div className="apix-card space-y-3 p-5">
                    <p className="font-semibold">Conclusion de la mission</p>
                    <label className="block text-sm font-medium">Opinion envisagée<select className={champ} disabled={verrou} value={conclusion.opinion} onChange={(x) => setConclusion({ ...conclusion, opinion: x.target.value })}>{Object.entries(OPINIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    <textarea className={champ} rows={5} disabled={verrou} value={conclusion.texte} onChange={(x) => setConclusion({ ...conclusion, texte: x.target.value })} placeholder="Synthèse des travaux, points clés, incidence des anomalies non corrigées, événements postérieurs, continuité d'exploitation…" />
                    {!verrou && <button onClick={() => enregistrer({ conclusion })} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer la conclusion</button>}
                  </div>
                </div>
              )}

              {onglet === "budget" && (
                <div className="space-y-4">
                  <div className="apix-card overflow-x-auto p-4">
                    <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Phase</th>{Object.entries(NIVEAUX).map(([k, l]) => <th key={k} className="p-2">{l} (h)</th>)}</tr></thead>
                      <tbody>{Object.entries(PHASES).map(([p, lp]) => <tr key={p}><td className="p-2">{lp}</td>{Object.keys(NIVEAUX).map((n) => <td key={n} className="p-2"><input type="number" min={0} disabled={verrou} className="w-24 rounded border border-border bg-background px-2 py-1" value={budget[p]?.[n] ?? 0} onChange={(x) => setBudget({ ...budget, [p]: { ...(budget[p] ?? {}), [n]: Number(x.target.value) } })} /></td>)}</tr>)}</tbody>
                    </table>
                    {!verrou && <button onClick={() => enregistrer({ budget })} className="apix-btn mt-3 rounded-lg px-4 py-2 text-sm">Enregistrer le budget</button>}
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{e.suiviBudget.lignes.map((l) => <Tuile key={l.niveau} libelle={l.libelle} valeur={`${l.reel} / ${l.prevu} h`} aide={l.prevu ? `${l.consommation} % consommé` : undefined} />)}<Tuile libelle="Total" valeur={`${e.suiviBudget.reel} / ${e.suiviBudget.prevu} h`} aide={`${e.suiviBudget.consommation} %`} /></div>
                  {e.suiviBudget.alerte && <p className="text-sm text-amber-700 dark:text-amber-300">{e.suiviBudget.alerte}</p>}
                  <p className="text-xs text-muted-foreground">Le réel provient des temps saisis sur la mission, ventilés par niveau selon le rôle de chaque collaborateur.</p>
                </div>
              )}

              {onglet === "revue" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="apix-card space-y-2 p-5">
                    <p className="font-semibold">État de la revue</p>
                    <p className="text-sm">Notes de revue ouvertes : <strong>{e.revue.commentairesOuverts}</strong></p>
                    <p className="text-sm">Sections du programme non revues : <strong>{e.revue.sectionsNonRevues}</strong> / {e.revue.sections}</p>
                    <p className="text-sm">Échantillons non revus : <strong>{e.revue.echantillonsNonRevus}</strong></p>
                    <Link href="/audit/missions" className="text-sm text-primary hover:underline">Traiter les notes et échantillons</Link>
                  </div>
                  <div className="apix-card space-y-3 p-5">
                    {(Object.keys(NIVEAUX_SIGNATURE) as Signature["niveau"][]).map((n) => {
                      const s = e.signatures.find((x) => x.niveau === n);
                      return (
                        <div key={n} className="rounded-lg border border-border p-3">
                          <p className="flex items-center gap-2 text-sm font-medium">{s ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : null}{NIVEAUX_SIGNATURE[n]}</p>
                          {s ? <p className="text-xs text-muted-foreground">{s.parNom}, le {dateFr(s.le)}</p> : (
                            <>
                              {e.bloquants[n].map((b, i) => <p key={i} className="text-xs text-amber-700 dark:text-amber-300">{b}</p>)}
                              <button disabled={verrou || e.bloquants[n].length > 0} onClick={() => signer(n)} className="apix-btn mt-2 rounded-lg px-3 py-1.5 text-xs disabled:opacity-50">Signer</button>
                            </>
                          )}
                        </div>
                      );
                    })}
                    {verrou && (
                      <div className="space-y-2 border-t border-border pt-3">
                        <p className="text-xs text-muted-foreground">Déverrouillage (administrateur) : motif obligatoire, tracé dans le journal ; les signatures de revue et d&apos;associé sont retirées.</p>
                        <textarea className={champ} rows={2} value={motif} onChange={(x) => setMotif(x.target.value)} placeholder="Motif du déverrouillage" />
                        <button disabled={motif.trim().length < 15} onClick={deverrouiller} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs"><Unlock className="h-3 w-3" />Déverrouiller</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
