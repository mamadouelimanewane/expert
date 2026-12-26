"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, fcfa, Message } from "@/components/rh/ui";
import type { Condition, Definition, Regle } from "@/lib/rh/remuneration";

type Indic = Record<string, { libelle: string; monetaire: boolean; unite: string }>;
type Plan = { id: string; nom: string; type: string; actif: boolean; definition: Definition };
type Calcul = { id: string; libelle: string; debut: string; fin: string; total: number; statut: string };
type Membre = { id: string; name: string; email: string; role: string };

const MODES: [Regle["mode"], string][] = [["FIXE", "Montant fixe"], ["TAUX", "Pourcentage ou montant par unité"], ["PALIERS", "Barème par paliers"], ["SEUIL", "Prime si seuil atteint"], ["OBJECTIF", "Prime sur objectif"], ["PART_ENVELOPPE", "Part d'enveloppe"]];
const OPS: Condition["operateur"][] = [">=", ">", "<=", "<", "="];
const STATUTS: Record<string, string> = { BROUILLON: "Brouillon", VALIDE: "Validé", REPORTE_EN_PAIE: "Reporté en paie", ANNULE: "Annulé" };
const num = (v: string) => (v === "" ? undefined : Number(v));

function premierEtDernier(periodicite: string) {
  const a = new Date(), y = a.getUTCFullYear(), m = a.getUTCMonth();
  const f = (d: Date) => d.toISOString().slice(0, 10);
  if (periodicite === "MENSUELLE") return [f(new Date(Date.UTC(y, m - 1, 1))), f(new Date(Date.UTC(y, m, 0)))];
  if (periodicite === "TRIMESTRIELLE") { const q = Math.floor(m / 3) - 1; return [f(new Date(Date.UTC(y, q * 3, 1))), f(new Date(Date.UTC(y, q * 3 + 3, 0)))]; }
  if (periodicite === "SEMESTRIELLE") return m < 6 ? [`${y - 1}-07-01`, `${y - 1}-12-31`] : [`${y}-01-01`, `${y}-06-30`];
  return [`${y - 1}-01-01`, `${y - 1}-12-31`];
}

export default function PlanRemunerationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [calculs, setCalculs] = useState<Calcul[]>([]);
  const [ind, setInd] = useState<Indic>({});
  const [personnel, setPersonnel] = useState<Membre[]>([]);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [periode, setPeriode] = useState({ libelle: "", debut: "", fin: "" });

  const charger = useCallback(async () => {
    const r = await appel<{ plan: Plan; calculs: Calcul[]; indicateurs: Indic }>(`/api/rh/plans/${id}`);
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setPlan(r.data.plan); setCalculs(r.data.calculs); setInd(r.data.indicateurs);
    const [d, f] = premierEtDernier(r.data.plan.definition.periodicite);
    setPeriode((p) => (p.debut ? p : { libelle: `${r.data.plan.nom} ${d.slice(0, 4)}`, debut: d, fin: f }));
    const pr = await appel<{ personnel: Membre[] }>("/api/rh/parametres");
    if (pr.ok) setPersonnel(pr.data.personnel ?? []);
  }, [id]);
  useEffect(() => { void charger(); }, [charger]);
  if (!plan) return <main className="mx-auto max-w-5xl space-y-5 p-6"><EnteteRH titre="Régime de rémunération" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;

  const def = plan.definition;
  const majDef = (patch: Partial<Definition>) => setPlan({ ...plan, definition: { ...def, ...patch } });
  const majRegle = (i: number, patch: Partial<Regle>) => majDef({ regles: def.regles.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const options = [...Object.entries(ind).map(([k, v]) => [k, v.libelle] as const), ...def.indicateursManuels.map((m) => [`MANUEL:${m.cle}`, `${m.libelle} (saisi)`] as const)];
  const selectIndic = (valeur: string, onChange: (v: string) => void, sauf: string[] = []) => <select className={champ} value={valeur} onChange={(e) => onChange(e.target.value)}>{options.filter(([k]) => !sauf.includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  const conditions = (liste: Condition[], onChange: (c: Condition[]) => void) => (
    <div className="space-y-1">
      {liste.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <div className="min-w-64 flex-1">{selectIndic(c.indicateur, (v) => onChange(liste.map((x, j) => (j === i ? { ...x, indicateur: v } : x))))}</div>
          <select className={`${champ} w-20`} value={c.operateur} onChange={(e) => onChange(liste.map((x, j) => (j === i ? { ...x, operateur: e.target.value as Condition["operateur"] } : x)))}>{OPS.map((o) => <option key={o}>{o}</option>)}</select>
          <input type="number" className={`${champ} w-36`} value={c.valeur} onChange={(e) => onChange(liste.map((x, j) => (j === i ? { ...x, valeur: Number(e.target.value) } : x)))} />
          <button className="text-xs text-red-700" onClick={() => onChange(liste.filter((_, j) => j !== i))}>Retirer</button>
        </div>
      ))}
      <button className="text-xs font-bold text-primary" onClick={() => onChange([...liste, { indicateur: "TAUX_CHARGEABILITE", operateur: ">=", valeur: 0 }])}>+ Condition</button>
    </div>
  );

  const enregistrer = async () => {
    const r = await appel(`/api/rh/plans/${id}`, "PUT", { nom: plan.nom, actif: plan.actif, definition: def });
    setMsg(r.ok ? { t: "Régime enregistré.", type: "ok" } : { t: r.data.error ?? "Enregistrement impossible.", type: "erreur" });
    return r.ok;
  };
  const calculer = async () => {
    if (!(await enregistrer())) return;
    const r = await appel<{ calcul: { id: string } }>("/api/rh/calculs", "POST", { planId: id, ...periode });
    if (r.ok) router.push(`/rh/remuneration/calculs/${r.data.calcul.id}`); else setMsg({ t: r.data.error ?? "Calcul impossible.", type: "erreur" });
  };
  const primes = plan.type === "PRIMES";

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <EnteteRH titre={plan.nom} sousTitre={primes ? "Régime de primes : règles, conditions, enveloppe et plafonds." : "Répartition du résultat entre associés : clés pondérées, minimums, prélèvements."} />
      <Link href="/rh/remuneration" className="text-sm text-primary">← Tous les régimes</Link>
      {msg && <Message texte={msg.t} type={msg.type} />}

      <section className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-4">
        <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Nom<input className={`${champ} mt-1`} value={plan.nom} onChange={(e) => setPlan({ ...plan, nom: e.target.value })} /></label>
        <label className="text-xs font-semibold text-muted-foreground">Périodicité<select className={`${champ} mt-1`} value={def.periodicite} onChange={(e) => majDef({ periodicite: e.target.value as Definition["periodicite"] })}>{[["MENSUELLE", "Mensuelle"], ["TRIMESTRIELLE", "Trimestrielle"], ["SEMESTRIELLE", "Semestrielle"], ["ANNUELLE", "Annuelle"], ["LIBRE", "Libre"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={plan.actif} onChange={(e) => setPlan({ ...plan, actif: e.target.checked })} />Régime actif</label>
      </section>

      <section className="space-y-2 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-bold">Critères saisis à la main</h2>
        <p className="text-xs text-muted-foreground">Pour ce que le logiciel ne mesure pas : note d&apos;évaluation, qualité, comportement, formation, implication… Les valeurs se saisissent au moment du calcul.</p>
        {def.indicateursManuels.map((m, i) => (
          <div key={i} className="flex gap-2"><input className={`${champ} w-40 font-mono`} value={m.cle} onChange={(e) => majDef({ indicateursManuels: def.indicateursManuels.map((x, j) => (j === i ? { ...x, cle: e.target.value.replace(/[^a-z0-9_-]/gi, "").slice(0, 30) } : x)) })} /><input className={champ} value={m.libelle} onChange={(e) => majDef({ indicateursManuels: def.indicateursManuels.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)) })} /><button className="text-xs text-red-700" onClick={() => majDef({ indicateursManuels: def.indicateursManuels.filter((_, j) => j !== i) })}>Retirer</button></div>
        ))}
        <button className="text-xs font-bold text-primary" onClick={() => majDef({ indicateursManuels: [...def.indicateursManuels, { cle: `critere${def.indicateursManuels.length + 1}`, libelle: "Nouveau critère" }] })}>+ Critère</button>
      </section>

      {primes ? (<>
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Bénéficiaires et conditions générales</h2>
          <div className="flex flex-wrap gap-4 text-sm">{([["SALARIES", "Collaborateurs (hors associés)"], ["TOUS", "Tout le personnel"], ["ASSOCIES", "Associés"], ["ROLES", "Par rôle"], ["LISTE", "Liste nominative"]] as const).map(([v, l]) => <label key={v} className="inline-flex items-center gap-1"><input type="radio" checked={def.beneficiaires.mode === v} onChange={() => majDef({ beneficiaires: { ...def.beneficiaires, mode: v } })} />{l}</label>)}</div>
          {def.beneficiaires.mode === "ROLES" && <div className="flex gap-3 text-sm">{["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"].map((r) => <label key={r} className="inline-flex items-center gap-1"><input type="checkbox" checked={def.beneficiaires.roles.includes(r)} onChange={(e) => majDef({ beneficiaires: { ...def.beneficiaires, roles: e.target.checked ? [...def.beneficiaires.roles, r] : def.beneficiaires.roles.filter((x) => x !== r) } })} />{r}</label>)}</div>}
          {def.beneficiaires.mode === "LISTE" && <div className="grid gap-1 md:grid-cols-3">{personnel.map((m) => <label key={m.id} className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={def.beneficiaires.userIds.includes(m.id)} onChange={(e) => majDef({ beneficiaires: { ...def.beneficiaires, userIds: e.target.checked ? [...def.beneficiaires.userIds, m.id] : def.beneficiaires.userIds.filter((x) => x !== m.id) } })} />{m.name || m.email}</label>)}</div>}
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={def.exclurePeriodeEssai} onChange={(e) => majDef({ exclurePeriodeEssai: e.target.checked })} />Exclure les personnes en période d&apos;essai</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={def.prorataPresence} onChange={(e) => majDef({ prorataPresence: e.target.checked })} />Prorata du temps de présence (entrées et sorties en cours de période)</label>
          </div>
          <p className="text-xs font-semibold text-muted-foreground">Conditions pour avoir droit à une prime (toutes doivent être remplies)</p>
          {conditions(def.conditionsGlobales, (c) => majDef({ conditionsGlobales: c }))}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Enveloppe</h2>
          <div className="flex flex-wrap items-end gap-3">
            <select className={`${champ} w-72`} value={def.enveloppe.mode} onChange={(e) => majDef({ enveloppe: { ...def.enveloppe, mode: e.target.value as Definition["enveloppe"]["mode"] } })}><option value="AUCUNE">Pas d&apos;enveloppe</option><option value="FIXE">Montant fixe</option><option value="POURCENT_CABINET">Pourcentage des honoraires du cabinet</option><option value="SAISIE">Montant saisi à chaque calcul</option></select>
            {def.enveloppe.mode === "FIXE" && <input type="number" className={`${champ} w-48`} value={def.enveloppe.montant} onChange={(e) => majDef({ enveloppe: { ...def.enveloppe, montant: Number(e.target.value) } })} />}
            {def.enveloppe.mode === "POURCENT_CABINET" && <><input type="number" step="0.1" className={`${champ} w-24`} value={def.enveloppe.taux} onChange={(e) => majDef({ enveloppe: { ...def.enveloppe, taux: Number(e.target.value) } })} /><span className="text-sm">% des honoraires</span><select className={`${champ} w-44`} value={def.enveloppe.base} onChange={(e) => majDef({ enveloppe: { ...def.enveloppe, base: e.target.value as "HONORAIRES_ENCAISSES" | "HONORAIRES_FACTURES" } })}><option value="HONORAIRES_ENCAISSES">encaissés (HT)</option><option value="HONORAIRES_FACTURES">facturés (HT)</option></select></>}
            {def.enveloppe.mode !== "AUCUNE" && <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={def.enveloppe.plafonnerLesPrimes} onChange={(e) => majDef({ enveloppe: { ...def.enveloppe, plafonnerLesPrimes: e.target.checked } })} />Les primes calculées ne peuvent pas dépasser l&apos;enveloppe</label>}
          </div>
          <p className="text-xs text-muted-foreground">Les règles « part d&apos;enveloppe » répartissent ce qui reste de l&apos;enveloppe après les autres primes.</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-bold">Règles de calcul</h2>
          {def.regles.map((r, i) => {
            const monetaire = ind[r.indicateur]?.monetaire;
            return (
              <div key={r.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="text-xs font-semibold text-muted-foreground">Libellé<input className={`${champ} mt-1`} value={r.libelle} onChange={(e) => majRegle(i, { libelle: e.target.value })} /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Mode<select className={`${champ} mt-1`} value={r.mode} onChange={(e) => majRegle(i, { mode: e.target.value as Regle["mode"] })}>{MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                  {r.mode !== "FIXE" && <label className="text-xs font-semibold text-muted-foreground">{r.mode === "PART_ENVELOPPE" ? "Réparti au prorata de" : "Indicateur"}<div className="mt-1">{selectIndic(r.indicateur, (v) => majRegle(i, { indicateur: v }))}</div></label>}
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  {(r.mode === "FIXE" || r.mode === "SEUIL") && <label className="text-xs font-semibold text-muted-foreground">Montant<input type="number" className={`${champ} mt-1 w-40`} value={r.montant ?? ""} onChange={(e) => majRegle(i, { montant: num(e.target.value) })} /></label>}
                  {r.mode === "SEUIL" && <label className="text-xs font-semibold text-muted-foreground">Si l&apos;indicateur atteint<input type="number" className={`${champ} mt-1 w-40`} value={r.seuil ?? ""} onChange={(e) => majRegle(i, { seuil: num(e.target.value) })} /></label>}
                  {(r.mode === "TAUX" || r.mode === "PALIERS") && <label className="text-xs font-semibold text-muted-foreground">Unité<select className={`${champ} mt-1 w-56`} value={r.unite ?? (monetaire ? "POURCENT" : "PAR_UNITE")} onChange={(e) => majRegle(i, { unite: e.target.value as Regle["unite"] })}><option value="POURCENT">% de l&apos;indicateur</option><option value="PAR_UNITE">Montant par unité ({ind[r.indicateur]?.unite || "unité"})</option>{r.mode === "PALIERS" && <option value="MONTANT">Montant fixe par palier</option>}</select></label>}
                  {r.mode === "TAUX" && <label className="text-xs font-semibold text-muted-foreground">Valeur<input type="number" step="0.01" className={`${champ} mt-1 w-32`} value={r.coefficient ?? ""} onChange={(e) => majRegle(i, { coefficient: num(e.target.value) })} /></label>}
                  {r.mode === "PALIERS" && <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={!!r.marginal} onChange={(e) => majRegle(i, { marginal: e.target.checked })} />Par tranches (chaque tranche à sa valeur)</label>}
                  {r.mode === "OBJECTIF" && <>
                    <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={!!r.objectifIndividuel} onChange={(e) => majRegle(i, { objectifIndividuel: e.target.checked })} />Objectif d&apos;heures de chacun (paramètres, au prorata de la période)</label>
                    {!r.objectifIndividuel && <label className="text-xs font-semibold text-muted-foreground">Objectif<input type="number" className={`${champ} mt-1 w-36`} value={r.objectif ?? ""} onChange={(e) => majRegle(i, { objectif: num(e.target.value) })} /></label>}
                    <label className="text-xs font-semibold text-muted-foreground">Prime à 100 %<input type="number" className={`${champ} mt-1 w-36`} value={r.montant ?? ""} onChange={(e) => majRegle(i, { montant: num(e.target.value) })} /></label>
                    <label className="text-xs font-semibold text-muted-foreground">Déclenchement (%)<input type="number" className={`${champ} mt-1 w-24`} value={r.declenchement ?? ""} onChange={(e) => majRegle(i, { declenchement: num(e.target.value) })} /></label>
                    <label className="text-xs font-semibold text-muted-foreground">Atteinte plafonnée à (%)<input type="number" className={`${champ} mt-1 w-24`} value={r.plafondAtteinte ?? ""} onChange={(e) => majRegle(i, { plafondAtteinte: num(e.target.value) })} /></label>
                  </>}
                  {r.mode === "PART_ENVELOPPE" && <label className="text-xs font-semibold text-muted-foreground">Part du reste de l&apos;enveloppe (%)<input type="number" className={`${champ} mt-1 w-24`} value={r.partEnveloppe ?? 100} onChange={(e) => majRegle(i, { partEnveloppe: num(e.target.value) })} /></label>}
                  {r.mode !== "PART_ENVELOPPE" && <>
                    <label className="text-xs font-semibold text-muted-foreground">Plancher<input type="number" className={`${champ} mt-1 w-32`} value={r.plancher ?? ""} onChange={(e) => majRegle(i, { plancher: num(e.target.value) })} /></label>
                    <label className="text-xs font-semibold text-muted-foreground">Plafond<input type="number" className={`${champ} mt-1 w-32`} value={r.plafond ?? ""} onChange={(e) => majRegle(i, { plafond: num(e.target.value) })} /></label>
                  </>}
                </div>
                {r.mode === "PALIERS" && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground">Paliers (à partir de … : valeur)</p>
                    {(r.paliers ?? []).map((p, k) => <div key={k} className="flex gap-2"><input type="number" className={`${champ} w-44`} value={p.seuil} onChange={(e) => majRegle(i, { paliers: (r.paliers ?? []).map((x, j) => (j === k ? { ...x, seuil: Number(e.target.value) } : x)) })} /><input type="number" step="0.01" className={`${champ} w-36`} value={p.valeur} onChange={(e) => majRegle(i, { paliers: (r.paliers ?? []).map((x, j) => (j === k ? { ...x, valeur: Number(e.target.value) } : x)) })} /><button className="text-xs text-red-700" onClick={() => majRegle(i, { paliers: (r.paliers ?? []).filter((_, j) => j !== k) })}>Retirer</button></div>)}
                    <button className="text-xs font-bold text-primary" onClick={() => majRegle(i, { paliers: [...(r.paliers ?? []), { seuil: 0, valeur: 0 }] })}>+ Palier</button>
                  </div>
                )}
                <div><p className="text-xs font-semibold text-muted-foreground">Conditions propres à cette règle</p>{conditions(r.conditions ?? [], (c) => majRegle(i, { conditions: c }))}</div>
                <div className="flex gap-3 text-xs"><button className="text-red-700" onClick={() => majDef({ regles: def.regles.filter((_, j) => j !== i) })}>Supprimer la règle</button>{i > 0 && <button className="text-muted-foreground" onClick={() => { const r2 = [...def.regles]; [r2[i - 1], r2[i]] = [r2[i], r2[i - 1]]; majDef({ regles: r2 }); }}>Monter</button>}</div>
              </div>
            );
          })}
          <button className={boutonSec} onClick={() => majDef({ regles: [...def.regles, { id: `r${Date.now().toString(36)}`, libelle: "Nouvelle règle", indicateur: "HEURES_FACTURABLES", mode: "TAUX", coefficient: 0 }] })}>+ Ajouter une règle</button>
        </section>

        <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="w-full font-bold">Limites par bénéficiaire</h2>
          <label className="text-xs font-semibold text-muted-foreground">Plancher total<input type="number" className={`${champ} mt-1 w-40`} value={def.plancher ?? ""} onChange={(e) => majDef({ plancher: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Plafond total<input type="number" className={`${champ} mt-1 w-40`} value={def.plafondMontant ?? ""} onChange={(e) => majDef({ plafondMontant: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Plafond en % du salaire de la période<input type="number" className={`${champ} mt-1 w-40`} value={def.plafondPctSalaire ?? ""} onChange={(e) => majDef({ plafondPctSalaire: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Arrondi à<input type="number" className={`${champ} mt-1 w-32`} value={def.arrondi} onChange={(e) => majDef({ arrondi: Number(e.target.value) || 0 })} /></label>
        </section>
      </>) : (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Clés de répartition</h2>
          <p className="text-xs text-muted-foreground">Le résultat distribuable (saisi à chaque calcul) est partagé selon ces clés, chacune avec son poids. Bénéficiaires : les associés déclarés dans les paramètres RH.</p>
          {def.repartition.cles.map((c, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <div className="min-w-64 flex-1">{selectIndic(c.indicateur, (v) => majDef({ repartition: { ...def.repartition, cles: def.repartition.cles.map((x, j) => (j === i ? { ...x, indicateur: v } : x)) } }))}</div>
              <input type="number" className={`${champ} w-24`} value={c.poids} onChange={(e) => majDef({ repartition: { ...def.repartition, cles: def.repartition.cles.map((x, j) => (j === i ? { ...x, poids: Number(e.target.value) } : x)) } })} /><span className="text-sm">poids</span>
              <button className="text-xs text-red-700" onClick={() => majDef({ repartition: { ...def.repartition, cles: def.repartition.cles.filter((_, j) => j !== i) } })}>Retirer</button>
            </div>
          ))}
          <button className="text-xs font-bold text-primary" onClick={() => majDef({ repartition: { ...def.repartition, cles: [...def.repartition.cles, { indicateur: "PARTS_ASSOCIE", poids: 0 }] } })}>+ Clé</button>
          <p className="text-xs text-muted-foreground">Total des poids : {def.repartition.cles.reduce((s, c) => s + c.poids, 0)} (ramené à 100 %).</p>
          <div className="flex flex-wrap items-end gap-4">
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={def.repartition.deduirePrelevements} onChange={(e) => majDef({ repartition: { ...def.repartition, deduirePrelevements: e.target.checked } })} />Déduire les prélèvements de la période</label>
            <label className="text-xs font-semibold text-muted-foreground">Plafond par associé<input type="number" className={`${champ} mt-1 w-44`} value={def.repartition.plafondParAssocie ?? ""} onChange={(e) => majDef({ repartition: { ...def.repartition, plafondParAssocie: e.target.value === "" ? null : Number(e.target.value) } })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Arrondi à<input type="number" className={`${champ} mt-1 w-32`} value={def.arrondi} onChange={(e) => majDef({ arrondi: Number(e.target.value) || 0 })} /></label>
          </div>
          <p className="text-xs font-semibold text-muted-foreground">Minimum garanti par associé (complété par les autres au prorata de leur part)</p>
          <div className="grid gap-2 md:grid-cols-3">{personnel.map((m) => <label key={m.id} className="text-xs text-muted-foreground">{m.name || m.email}<input type="number" className={`${champ} mt-1`} value={def.repartition.minimumGaranti[m.id] ?? ""} onChange={(e) => { const g = { ...def.repartition.minimumGaranti }; if (e.target.value === "") delete g[m.id]; else g[m.id] = Number(e.target.value); majDef({ repartition: { ...def.repartition, minimumGaranti: g } }); }} /></label>)}</div>
        </section>
      )}

      <div className="flex gap-2"><button className={bouton} onClick={() => void enregistrer()}>Enregistrer le régime</button></div>

      <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <h2 className="font-bold">Lancer un calcul</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">Libellé<input className={`${champ} mt-1 w-72`} value={periode.libelle} onChange={(e) => setPeriode({ ...periode, libelle: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Du<input type="date" className={`${champ} mt-1`} value={periode.debut} onChange={(e) => setPeriode({ ...periode, debut: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Au<input type="date" className={`${champ} mt-1`} value={periode.fin} onChange={(e) => setPeriode({ ...periode, fin: e.target.value })} /></label>
          <button className={bouton} disabled={!periode.libelle || !periode.debut || !periode.fin} onClick={() => void calculer()}>Enregistrer et calculer</button>
        </div>
        {calculs.length > 0 && <table className="w-full text-sm"><tbody>{calculs.map((c) => <tr key={c.id} className="border-t border-border"><td className="py-2"><Link className="font-semibold hover:underline" href={`/rh/remuneration/calculs/${c.id}`}>{c.libelle}</Link></td><td>{dateFr(c.debut)} → {dateFr(c.fin)}</td><td className="text-right tabular-nums">{fcfa(c.total)}</td><td className="pl-3">{STATUTS[c.statut] ?? c.statut}</td></tr>)}</tbody></table>}
      </section>
    </main>
  );
}
