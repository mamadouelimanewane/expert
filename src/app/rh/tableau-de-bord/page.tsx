"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { appel, champ, EnteteRH, fcfa, Message } from "@/components/rh/ui";

type D = {
  annee: number; dossierInterne: boolean;
  effectif: { effectifDebut: number; effectifFin: number; entrees: number; sorties: number; rotation: number | null; ancienneteMoyenne: number | null; absenteisme: number | null };
  contrats: Record<string, number>; stagiairesExpertise: number;
  masseSalariale: { brut: number; charges: number; net: number; bulletins: number };
  absences: { joursAbsence: number; joursConges: number };
  formation: { heures: number; cout: number; prevues: number; objectif: number | null };
  formationParPersonne: { nom: string; heures: number; prevues: number }[];
  evaluations: { realisees: number; aFaire: string[]; noteMoyenne: number | null; noteMax: number };
  echeances: { nom: string; niveau: string; message: string }[];
  documents: { nom: string; titre: string; jours: number }[];
};
const Carte = ({ l, v, s }: { l: string; v: string | number; s?: string }) => <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold tabular-nums">{v}</p>{s && <p className="text-xs text-muted-foreground">{s}</p>}</div>;

export default function TableauDeBordRHPage() {
  const [annee, setAnnee] = useState(new Date().getUTCFullYear());
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void appel<D>(`/api/rh/tableau-de-bord?annee=${annee}`).then((r) => (r.ok ? setD(r.data) : setMsg(r.data.error ?? "Chargement impossible."))); }, [annee]);
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre="Tableau de bord RH" sousTitre="L'équipe du cabinet en chiffres : effectif, mouvements, absences, masse salariale, formation, entretiens, échéances." />
      {msg && <Message texte={msg} type="erreur" />}
      <select className={`${champ} w-28`} value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>{[annee - 2, annee - 1, annee, annee + 1].map((a) => <option key={a}>{a}</option>)}</select>
      {d && <>
        {!d.dossierInterne && <Message texte="Créez le dossier interne (onglet Personnel) pour suivre l'effectif et la masse salariale." />}
        <div className="grid gap-3 md:grid-cols-4">
          <Carte l="Effectif au 31/12" v={d.effectif.effectifFin} s={`${d.effectif.effectifDebut} au 1er janvier · ${d.stagiairesExpertise} stagiaire(s) expertise`} />
          <Carte l="Entrées / sorties" v={`${d.effectif.entrees} / ${d.effectif.sorties}`} s={d.effectif.rotation != null ? `rotation ${d.effectif.rotation} %` : undefined} />
          <Carte l="Ancienneté moyenne" v={d.effectif.ancienneteMoyenne != null ? `${d.effectif.ancienneteMoyenne} ans` : "—"} />
          <Carte l="Absentéisme (hors congés)" v={d.effectif.absenteisme != null ? `${d.effectif.absenteisme} %` : "—"} s={`${d.absences.joursAbsence} j d'absence · ${d.absences.joursConges} j de congés`} />
          <Carte l="Masse salariale brute" v={fcfa(d.masseSalariale.brut)} s={`${d.masseSalariale.bulletins} bulletins`} />
          <Carte l="Charges patronales" v={fcfa(d.masseSalariale.charges)} s={`coût total ${fcfa(d.masseSalariale.brut + d.masseSalariale.charges)}`} />
          <Carte l="Formation" v={`${d.formation.heures} h`} s={`${d.formation.prevues} h prévues · ${fcfa(d.formation.cout)}`} />
          <Carte l="Entretiens réalisés" v={d.evaluations.realisees} s={d.evaluations.noteMoyenne != null ? `note moyenne ${d.evaluations.noteMoyenne} / ${d.evaluations.noteMax}` : undefined} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-bold">Contrats en cours</h2>{Object.entries(d.contrats).map(([k, v]) => <p key={k} className="flex justify-between text-sm"><span>{k}</span><b>{v}</b></p>)}{!Object.keys(d.contrats).length && <p className="text-sm text-muted-foreground">—</p>}</section>
          <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-bold">Entretiens à mener</h2>{d.evaluations.aFaire.length ? <p className="text-sm">{d.evaluations.aFaire.join(", ")}</p> : <p className="text-sm text-muted-foreground">{d.evaluations.realisees ? "Tout le monde a eu son entretien." : "Aucun collaborateur rattaché à une fiche salarié : rattachez-les dans l'onglet Personnel."}</p>}<Link href="/rh/evaluations" className="mt-2 inline-block text-xs font-bold text-primary">Ouvrir une campagne →</Link></section>
          <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-bold">Échéances de contrats</h2>{d.echeances.length ? d.echeances.map((e, i) => <p key={i} className={`text-sm ${e.niveau === "urgent" ? "text-red-700" : "text-amber-700"}`}><b>{e.nom}</b> : {e.message}</p>) : <p className="text-sm text-muted-foreground">Aucune.</p>}</section>
          <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-bold">Documents à renouveler</h2>{d.documents.length ? d.documents.map((x, i) => <p key={i} className={`text-sm ${x.jours < 0 ? "text-red-700" : "text-amber-700"}`}><b>{x.nom}</b> : {x.titre} {x.jours < 0 ? `expiré depuis ${-x.jours} j` : `expire dans ${x.jours} j`}</p>) : <p className="text-sm text-muted-foreground">Aucun.</p>}</section>
        </div>
      </>}
    </main>
  );
}
