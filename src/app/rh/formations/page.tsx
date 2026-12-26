"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { appel, bouton, champ, dateFr, EnteteRH, fcfa, Message } from "@/components/rh/ui";

type F = { id: string; userId: string; nom: string; intitule: string; organisme: string | null; debut: string | null; fin: string | null; heures: number; cout: number; statut: string };
type Bilan = { userId: string; nom: string; heures: number; cout: number; prevues: number; objectif: number | null; atteinte: number | null };
type D = { direction: boolean; annee: number; formations: F[]; parPersonne: Bilan[]; objectif: number | null; personnel: { id: string; nom: string }[]; moi: string };
const STATUTS: Record<string, string> = { DEMANDEE: "Demandée", PLANIFIEE: "Planifiée", REALISEE: "Réalisée", ANNULEE: "Annulée" };

export default function PlanFormationPage() {
  const [annee, setAnnee] = useState(new Date().getUTCFullYear());
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [f, setF] = useState({ intitule: "", organisme: "", debut: "", fin: "", heures: "", cout: "", statut: "PLANIFIEE", userIds: [] as string[] });
  const charger = useCallback(async () => { const r = await appel<D>(`/api/rh/formations?annee=${annee}`); if (r.ok) setD(r.data); else setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); }, [annee]);
  useEffect(() => { void charger(); }, [charger]);
  const creer = async () => {
    const userIds = d?.direction ? f.userIds : [d?.moi ?? ""];
    const r = await appel<{ creees: number }>("/api/rh/formations", "POST", { userIds, intitule: f.intitule, organisme: f.organisme || null, debut: f.debut || null, fin: f.fin || null, heures: Number(f.heures) || 0, cout: Number(f.cout) || 0, statut: d?.direction ? f.statut : "DEMANDEE" });
    if (r.ok) { setMsg({ t: `${r.data.creees} inscription(s) enregistrée(s).`, type: "ok" }); setF({ ...f, intitule: "", organisme: "", userIds: [] }); void charger(); } else setMsg({ t: r.data.error ?? "Enregistrement impossible.", type: "erreur" });
  };
  const statut = async (id: string, s: string) => { const r = await appel(`/api/rh/formations/${id}`, "PATCH", { statut: s }); if (r.ok) void charger(); else setMsg({ t: r.data.error ?? "Action impossible.", type: "erreur" }); };
  if (!d) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Plan de formation" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;
  const totaux = d.parPersonne.reduce((t, x) => ({ h: t.h + x.heures, c: t.c + x.cout, p: t.p + x.prevues }), { h: 0, c: 0, p: 0 });
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre="Plan de formation" sousTitre="Formations prévues et réalisées, heures et budget, par collaborateur." direction={d.direction} />
      {msg && <Message texte={msg.t} type={msg.type} />}
      <div className="flex items-center gap-3"><select className={`${champ} w-28`} value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>{[annee - 1, annee, annee + 1].map((a) => <option key={a}>{a}</option>)}</select><span className="text-sm text-muted-foreground">{totaux.h} h réalisées · {totaux.p} h prévues · {fcfa(totaux.c)} dépensés{d.objectif ? ` · objectif ${d.objectif} h par personne` : ""}</span></div>
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-bold">{d.direction ? "Inscrire à une formation" : "Demander une formation"}</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Intitulé<input className={`${champ} mt-1`} value={f.intitule} onChange={(e) => setF({ ...f, intitule: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Organisme<input className={`${champ} mt-1`} value={f.organisme} onChange={(e) => setF({ ...f, organisme: e.target.value })} /></label>
          {d.direction && <label className="text-xs font-semibold text-muted-foreground">Statut<select className={`${champ} mt-1`} value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>{Object.entries(STATUTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
          <label className="text-xs font-semibold text-muted-foreground">Début<input type="date" className={`${champ} mt-1`} value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Fin<input type="date" className={`${champ} mt-1`} value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Heures (par personne)<input type="number" className={`${champ} mt-1`} value={f.heures} onChange={(e) => setF({ ...f, heures: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Coût (par personne)<input type="number" className={`${champ} mt-1`} value={f.cout} onChange={(e) => setF({ ...f, cout: e.target.value })} /></label>
        </div>
        {d.direction && <div className="grid gap-1 md:grid-cols-4">{d.personnel.map((p) => <label key={p.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.userIds.includes(p.id)} onChange={(e) => setF({ ...f, userIds: e.target.checked ? [...f.userIds, p.id] : f.userIds.filter((x) => x !== p.id) })} />{p.nom}</label>)}</div>}
        <button className={bouton} disabled={!f.intitule || (d.direction && !f.userIds.length)} onClick={() => void creer()}>Enregistrer</button>
      </section>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Collaborateur</th><th className="p-3 text-right">Réalisées</th><th className="p-3 text-right">Prévues</th><th className="p-3 text-right">Objectif</th><th className="p-3 text-right">Coût</th></tr></thead>
        <tbody>{d.parPersonne.map((b) => <tr key={b.userId} className="border-t border-border"><td className="p-3"><Link href={`/rh/dossier/${b.userId}`} className="font-semibold hover:underline">{b.nom}</Link></td><td className="p-3 text-right">{b.heures} h</td><td className="p-3 text-right">{b.prevues} h</td><td className={`p-3 text-right ${b.atteinte != null && b.atteinte < 100 ? "text-amber-700" : ""}`}>{b.atteinte != null ? `${b.atteinte} %` : "—"}</td><td className="p-3 text-right tabular-nums">{fcfa(b.cout)}</td></tr>)}</tbody>
      </table></div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Formation</th><th className="p-3">Collaborateur</th><th className="p-3">Dates</th><th className="p-3 text-right">Heures</th><th className="p-3 text-right">Coût</th><th className="p-3">Statut</th></tr></thead>
        <tbody>{d.formations.map((x) => (
          <tr key={x.id} className="border-t border-border"><td className="p-3 font-semibold">{x.intitule}<span className="block text-xs font-normal text-muted-foreground">{x.organisme}</span></td><td className="p-3">{x.nom}</td><td className="p-3">{x.debut ? `${dateFr(x.debut)}${x.fin ? ` → ${dateFr(x.fin)}` : ""}` : "—"}</td><td className="p-3 text-right">{x.heures}</td><td className="p-3 text-right tabular-nums">{fcfa(x.cout)}</td>
            <td className="p-3">{d.direction ? <select className={`${champ} w-36`} value={x.statut} onChange={(e) => void statut(x.id, e.target.value)}>{Object.entries(STATUTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : STATUTS[x.statut]}</td></tr>
        ))}</tbody>
      </table></div>
    </main>
  );
}
