"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { appel, bouton, champ, dateFr, EnteteRH, Message } from "@/components/rh/ui";

type E = { id: string; userId: string; nom: string; evaluateur: string; libelle: string; periodeDebut: string; periodeFin: string; dateEntretien: string | null; noteGlobale: number | null; statut: string };
type D = { evaluations: E[]; peutCreer: boolean; personnel: { id: string; nom: string }[]; noteMax: number; moi: string };
const STATUTS: Record<string, string> = { BROUILLON: "En préparation", PARTAGEE: "Partagé, en attente du collaborateur", ACCEPTEE: "Clos" };

export default function EntretiensPage() {
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const a = new Date().getUTCFullYear();
  const [f, setF] = useState({ libelle: `Entretien annuel ${a}`, periodeDebut: `${a}-01-01`, periodeFin: `${a}-12-31`, userIds: [] as string[] });
  const charger = useCallback(async () => { const r = await appel<D>("/api/rh/evaluations"); if (r.ok) setD(r.data); else setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const creer = async () => {
    const r = await appel<{ creees: number }>("/api/rh/evaluations", "POST", f);
    if (r.ok) { setMsg({ t: `${r.data.creees} entretien(s) ouvert(s).`, type: "ok" }); setF({ ...f, userIds: [] }); void charger(); } else setMsg({ t: r.data.error ?? "Création impossible.", type: "erreur" });
  };
  if (!d) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Entretiens d'évaluation" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre="Entretiens d'évaluation" sousTitre="Grille de critères pondérés du cabinet, objectifs, commentaires du collaborateur." direction={d.peutCreer} />
      {msg && <Message texte={msg.t} type={msg.type} />}
      {d.peutCreer && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Ouvrir une campagne</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-xs font-semibold text-muted-foreground">Libellé<input className={`${champ} mt-1`} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">Période évaluée : du<input type="date" className={`${champ} mt-1`} value={f.periodeDebut} onChange={(e) => setF({ ...f, periodeDebut: e.target.value })} /></label>
            <label className="text-xs font-semibold text-muted-foreground">au<input type="date" className={`${champ} mt-1`} value={f.periodeFin} onChange={(e) => setF({ ...f, periodeFin: e.target.value })} /></label>
          </div>
          <div className="grid gap-1 md:grid-cols-4">{d.personnel.map((p) => <label key={p.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.userIds.includes(p.id)} onChange={(e) => setF({ ...f, userIds: e.target.checked ? [...f.userIds, p.id] : f.userIds.filter((x) => x !== p.id) })} />{p.nom}</label>)}</div>
          <button className={bouton} disabled={!f.userIds.length} onClick={() => void creer()}>Ouvrir les entretiens ({f.userIds.length})</button>
          <p className="text-xs text-muted-foreground">Les objectifs fixés lors de l&apos;entretien précédent sont repris automatiquement pour être évalués.</p>
        </section>
      )}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">{!d.evaluations.length ? <p className="p-4 text-sm text-muted-foreground">Aucun entretien.</p> : <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Collaborateur</th><th className="p-3">Entretien</th><th className="p-3">Évaluateur</th><th className="p-3 text-right">Note / {d.noteMax}</th><th className="p-3">Étape</th></tr></thead>
        <tbody>{d.evaluations.map((e) => <tr key={e.id} className="border-t border-border"><td className="p-3 font-semibold">{e.nom}</td><td className="p-3"><Link href={`/rh/evaluations/${e.id}`} className="text-primary hover:underline">{e.libelle}</Link><span className="block text-xs text-muted-foreground">{dateFr(e.periodeDebut)} → {dateFr(e.periodeFin)}</span></td><td className="p-3">{e.evaluateur}</td><td className="p-3 text-right font-semibold">{e.noteGlobale ?? "—"}</td><td className="p-3">{STATUTS[e.statut]}{e.statut === "PARTAGEE" && e.userId === d.moi ? <span className="block text-xs font-bold text-primary">À lire et commenter</span> : null}</td></tr>)}</tbody>
      </table>}</div>
    </main>
  );
}
