"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, isoJour, Message } from "@/components/rh/ui";
import { atteinteObjectifs, noteGlobale, type NoteCritere, type ObjectifEval } from "@/lib/rh/dossier";
import { confirmer } from "@/components/ui/Confirmation";

type Ev = { id: string; userId: string; nom: string; evaluateur: string; libelle: string; periodeDebut: string; periodeFin: string; dateEntretien: string | null; criteres: NoteCritere[]; objectifs: ObjectifEval[]; objectifsSuivants: ObjectifEval[] | null; noteGlobale: number | null; pointsForts: string | null; axesProgres: string | null; souhaitsCollaborateur: string | null; commentaireCollaborateur: string | null; statut: string; partageeLe: string | null; accepteeLe: string | null };
const STATUTS: Record<string, string> = { BROUILLON: "En préparation", PARTAGEE: "Partagé avec le collaborateur", ACCEPTEE: "Clos (pris connaissance)" };

export default function EntretienPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [e, setE] = useState<Ev | null>(null);
  const [role, setRole] = useState({ evaluateur: false, interesse: false });
  const [noteMax, setNoteMax] = useState(5);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const charger = useCallback(async () => {
    const r = await appel<{ evaluation: Ev; role: { evaluateur: boolean; interesse: boolean }; noteMax: number }>(`/api/rh/evaluations/${id}`);
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setE({ ...r.data.evaluation, objectifsSuivants: r.data.evaluation.objectifsSuivants ?? [] }); setRole(r.data.role); setNoteMax(r.data.noteMax);
  }, [id]);
  useEffect(() => { void charger(); }, [charger]);
  const note = useMemo(() => (e ? noteGlobale(e.criteres) : null), [e]);
  if (!e) return <main className="mx-auto max-w-4xl space-y-5 p-6"><EnteteRH titre="Entretien" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;

  const editable = role.evaluateur && e.statut === "BROUILLON";
  const commentable = role.interesse && e.statut === "PARTAGEE";
  const envoyer = async (action: string) => {
    const corps = editable ? { action, criteres: e.criteres, objectifs: e.objectifs, objectifsSuivants: e.objectifsSuivants, dateEntretien: e.dateEntretien ? isoJour(e.dateEntretien) : null, pointsForts: e.pointsForts ?? "", axesProgres: e.axesProgres ?? "" } : commentable ? { action, souhaitsCollaborateur: e.souhaitsCollaborateur ?? "", commentaireCollaborateur: e.commentaireCollaborateur ?? "" } : { action };
    const r = await appel(`/api/rh/evaluations/${id}`, "PATCH", corps);
    setMsg(r.ok ? { t: action === "PARTAGER" ? "Entretien partagé avec le collaborateur." : action === "ACCEPTER" ? "Vous avez attesté avoir pris connaissance de l'entretien." : "Enregistré.", type: "ok" } : { t: r.data.error ?? "Action impossible.", type: "erreur" });
    if (r.ok) void charger();
  };
  const majObj = (cle: "objectifs" | "objectifsSuivants", i: number, patch: Partial<ObjectifEval>) => setE({ ...e, [cle]: (e[cle] ?? []).map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const listeObjectifs = (cle: "objectifs" | "objectifsSuivants", avecAtteinte: boolean) => (
    <div className="space-y-2">
      {(e[cle] ?? []).map((o, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          {editable ? <input className={`${champ} min-w-64 flex-1`} value={o.libelle} onChange={(x) => majObj(cle, i, { libelle: x.target.value })} /> : <span className="flex-1 text-sm">{o.libelle}</span>}
          {avecAtteinte && (editable ? <><input type="number" className={`${champ} w-24`} value={o.atteinte ?? ""} onChange={(x) => majObj(cle, i, { atteinte: x.target.value === "" ? null : Number(x.target.value) })} /><span className="text-sm">%</span></> : <span className="text-sm font-semibold">{o.atteinte != null ? `${o.atteinte} %` : "—"}</span>)}
          {editable && <button className="text-xs text-red-700" onClick={() => setE({ ...e, [cle]: (e[cle] ?? []).filter((_, j) => j !== i) })}>Retirer</button>}
        </div>
      ))}
      {editable && <button className="text-xs font-bold text-primary" onClick={() => setE({ ...e, [cle]: [...(e[cle] ?? []), { libelle: "", atteinte: null }] })}>+ Objectif</button>}
      {!(e[cle] ?? []).length && !editable && <p className="text-sm text-muted-foreground">Aucun.</p>}
    </div>
  );
  const zone = (cle: "pointsForts" | "axesProgres" | "souhaitsCollaborateur" | "commentaireCollaborateur", modifiable: boolean) => modifiable ? <textarea rows={4} className={champ} value={e[cle] ?? ""} onChange={(x) => setE({ ...e, [cle]: x.target.value })} /> : <p className="whitespace-pre-wrap text-sm">{e[cle] || "—"}</p>;

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6 print:p-0">
      <div className="print:hidden"><EnteteRH titre={`${e.libelle} — ${e.nom}`} sousTitre={`Période du ${dateFr(e.periodeDebut)} au ${dateFr(e.periodeFin)} · évaluateur : ${e.evaluateur} · ${STATUTS[e.statut]}`} direction={role.evaluateur} /></div>
      <h1 className="hidden text-xl font-bold print:block">{e.libelle} — {e.nom} ({dateFr(e.periodeDebut)} au {dateFr(e.periodeFin)})</h1>
      <Link href="/rh/evaluations" className="text-sm text-primary print:hidden">← Tous les entretiens</Link>
      {msg && <Message texte={msg.t} type={msg.type} />}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-bold">Évaluation des critères (0 à {noteMax})</h2>
          <label className="text-xs font-semibold text-muted-foreground">Date de l&apos;entretien{editable ? <input type="date" className={`${champ} ml-2 inline w-44`} value={isoJour(e.dateEntretien)} onChange={(x) => setE({ ...e, dateEntretien: x.target.value || null })} /> : <span className="ml-2 text-sm text-foreground">{dateFr(e.dateEntretien)}</span>}</label>
        </div>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Critère</th><th className="text-right">Poids</th><th className="text-right">Note</th><th className="pl-3">Commentaire</th></tr></thead>
          <tbody>{e.criteres.map((c, i) => (
            <tr key={c.cle} className="border-t border-border">
              <td className="py-2">{c.libelle}</td><td className="py-2 text-right text-muted-foreground">{c.poids}</td>
              <td className="py-2 text-right">{editable ? <input type="number" min={0} max={noteMax} step={0.5} className={`${champ} w-20`} value={c.note ?? ""} onChange={(x) => setE({ ...e, criteres: e.criteres.map((k, j) => (j === i ? { ...k, note: x.target.value === "" ? null : Number(x.target.value) } : k)) })} /> : <b>{c.note ?? "—"}</b>}</td>
              <td className="py-2 pl-3">{editable ? <input className={champ} value={c.commentaire ?? ""} onChange={(x) => setE({ ...e, criteres: e.criteres.map((k, j) => (j === i ? { ...k, commentaire: x.target.value } : k)) })} /> : <span className="text-muted-foreground">{c.commentaire}</span>}</td>
            </tr>
          ))}</tbody>
        </table>
        <p className="text-right text-sm">Note globale pondérée : <b className="text-lg">{note ?? "—"}</b> / {noteMax}</p>
      </section>

      <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Objectifs de la période {atteinteObjectifs(e.objectifs) != null && <span className="text-sm font-normal text-muted-foreground">(atteinte moyenne {atteinteObjectifs(e.objectifs)} %)</span>}</h2>{listeObjectifs("objectifs", true)}</section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Points forts</h2>{zone("pointsForts", editable)}</section>
        <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Axes de progrès</h2>{zone("axesProgres", editable)}</section>
      </div>
      <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Objectifs pour la période suivante</h2>{listeObjectifs("objectifsSuivants", false)}</section>
      {e.statut !== "BROUILLON" && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Souhaits du collaborateur (formation, évolution…)</h2>{zone("souhaitsCollaborateur", commentable)}</section>
          <section className="space-y-2 rounded-2xl border border-border bg-card p-5"><h2 className="font-bold">Commentaire du collaborateur</h2>{zone("commentaireCollaborateur", commentable)}</section>
        </div>
      )}
      {e.accepteeLe && <p className="text-sm text-muted-foreground">Pris connaissance par {e.nom} le {dateFr(e.accepteeLe)}.</p>}

      <div className="flex flex-wrap gap-2 print:hidden">
        {editable && <button className={boutonSec} onClick={() => void envoyer("ENREGISTRER")}>Enregistrer</button>}
        {editable && <button className={bouton} onClick={async () => { if ((await confirmer("Partager l'entretien avec le collaborateur ? Vous pourrez le rouvrir tant qu'il ne l'a pas validé."))) void envoyer("PARTAGER"); }}>Partager avec le collaborateur</button>}
        {role.evaluateur && e.statut === "PARTAGEE" && <button className={boutonSec} onClick={() => void envoyer("ROUVRIR")}>Rouvrir pour modification</button>}
        {commentable && <button className={boutonSec} onClick={() => void envoyer("ENREGISTRER")}>Enregistrer mes commentaires</button>}
        {commentable && <button className={bouton} onClick={async () => { if ((await confirmer("Attester avoir pris connaissance de cet entretien ? Il sera clos."))) void envoyer("ACCEPTER"); }}>J&apos;ai pris connaissance</button>}
        <button className={boutonSec} onClick={() => window.print()}>Imprimer</button>
      </div>
    </main>
  );
}
