"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { appel, bouton, boutonSec, champ, dateFr, EnteteRH, Message } from "@/components/rh/ui";

type Demande = { id: string; userId: string; nom: string; type: string; debut: string; fin: string; jours: number; motif: string | null; statut: string; commentaire: string | null };
type TypeAbs = { code: string; libelle: string; decompteConges: boolean; paye: boolean; justificatif: boolean };
type Liste = { demandes: Demande[]; peutValider: boolean; direction: boolean; moi: string; personnel: { id: string; nom: string }[] };
type Params = { parametres: { typesAbsence: TypeAbs[]; periodesBloquees: { debut: string; fin: string; motif: string }[]; joursCongesParMois: number | null }; suggestion: { taux: number | null; note: string }; direction: boolean };
type Simulation = { jours: number; solde: { solde: number; acquis: number; pris: number; enAttente: number; tauxManquant: boolean }; erreurs: string[]; alertes: string[] };

const STATUTS: Record<string, string> = { DEMANDEE: "En attente", VALIDEE: "Validée", REFUSEE: "Refusée", ANNULEE: "Annulée" };
const PASTILLE: Record<string, string> = { DEMANDEE: "bg-amber-100 text-amber-800", VALIDEE: "bg-emerald-100 text-emerald-800", REFUSEE: "bg-red-100 text-red-800", ANNULEE: "bg-muted text-muted-foreground" };
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export default function CongesPage() {
  const [annee, setAnnee] = useState(new Date().getUTCFullYear());
  const [l, setL] = useState<Liste | null>(null);
  const [p, setP] = useState<Params | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [f, setF] = useState({ userId: "", type: "CP", debut: "", fin: "", demiJourneeDebut: false, demiJourneeFin: false, motif: "" });
  const [sim, setSim] = useState<Simulation | null>(null);
  const [mois, setMois] = useState(new Date().getUTCMonth());

  const charger = useCallback(async () => {
    const [a, b] = await Promise.all([appel<Liste>(`/api/rh/conges?annee=${annee}`), appel<Params>("/api/rh/parametres")]);
    if (!a.ok) { setMsg({ t: a.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setL(a.data); if (b.ok) setP(b.data);
  }, [annee]);
  useEffect(() => { void charger(); }, [charger]);

  const corps = (simulation: boolean) => ({ ...f, userId: f.userId || undefined, motif: f.motif || undefined, simulation });
  useEffect(() => {
    if (!f.debut || !f.fin) { setSim(null); return; }
    const t = setTimeout(async () => { const r = await appel<Simulation>("/api/rh/conges", "POST", corps(true)); if (r.ok) setSim(r.data); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);
  const envoyer = async () => {
    const r = await appel<Simulation>("/api/rh/conges", "POST", corps(false));
    if (!r.ok) { setMsg({ t: r.data.error ?? r.data.erreurs?.join(" ") ?? "Demande refusée.", type: "erreur" }); return; }
    setMsg({ t: `Demande enregistrée (${r.data.jours} jour(s)).`, type: "ok" }); setF({ ...f, debut: "", fin: "", motif: "" }); void charger();
  };
  const decider = async (id: string, action: string) => {
    const commentaire = action === "REFUSER" ? window.prompt("Motif du refus (facultatif)") ?? undefined : undefined;
    const r = await appel(`/api/rh/conges/${id}`, "PATCH", { action, commentaire });
    setMsg(r.ok ? { t: "Demande mise à jour.", type: "ok" } : { t: r.data.error ?? "Action impossible.", type: "erreur" });
    void charger();
  };

  const types = p?.parametres.typesAbsence ?? [];
  const libelle = (c: string) => types.find((t) => t.code === c)?.libelle ?? c;
  const jours = useMemo(() => Array.from({ length: new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate() }, (_, i) => new Date(Date.UTC(annee, mois, i + 1))), [annee, mois]);
  if (!l) return <main className="mx-auto max-w-6xl space-y-5 p-6"><EnteteRH titre="Congés et absences" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;
  const mesDemandes = l.demandes.filter((d) => d.userId === l.moi);
  const aValider = l.peutValider ? l.demandes.filter((d) => d.statut === "DEMANDEE" && d.userId !== l.moi) : [];
  const actives = l.demandes.filter((d) => ["DEMANDEE", "VALIDEE"].includes(d.statut));
  const bloque = (j: Date) => p?.parametres.periodesBloquees.some((b) => b.debut <= j.toISOString().slice(0, 10) && b.fin >= j.toISOString().slice(0, 10));

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <EnteteRH titre="Congés et absences" sousTitre="Demandes, validation, soldes et planning de l'équipe." direction={l.direction} />
      {msg && <Message texte={msg.t} type={msg.type} />}
      {p && p.parametres.joursCongesParMois == null && <Message texte={`Le taux d'acquisition des congés n'est pas paramétré : les soldes ne sont pas calculés. ${p.suggestion.note}`} />}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-bold">Nouvelle demande</h2>
        <div className="grid gap-3 md:grid-cols-4">
          {l.direction && <label className="text-xs font-semibold text-muted-foreground">Pour<select className={`${champ} mt-1`} value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}><option value="">Moi-même</option>{l.personnel.filter((x) => x.id !== l.moi).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>}
          <label className="text-xs font-semibold text-muted-foreground">Type<select className={`${champ} mt-1`} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{types.map((t) => <option key={t.code} value={t.code}>{t.libelle}</option>)}</select></label>
          <label className="text-xs font-semibold text-muted-foreground">Du<input type="date" className={`${champ} mt-1`} value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value, fin: f.fin || e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Au<input type="date" className={`${champ} mt-1`} value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.demiJourneeDebut} onChange={(e) => setF({ ...f, demiJourneeDebut: e.target.checked })} />Premier jour : après-midi seulement</label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={f.demiJourneeFin} onChange={(e) => setF({ ...f, demiJourneeFin: e.target.checked })} />Dernier jour : matin seulement</label>
          <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Motif<input className={`${champ} mt-1`} value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} /></label>
        </div>
        {sim && (
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p><b>{sim.jours}</b> jour(s) décompté(s){sim.solde.tauxManquant ? "" : <> · solde actuel <b>{sim.solde.solde}</b> j (acquis {sim.solde.acquis}, pris {sim.solde.pris}, en attente {sim.solde.enAttente})</>}</p>
            {sim.erreurs.map((e) => <p key={e} className="text-red-700">{e}</p>)}
            {sim.alertes.map((e) => <p key={e} className="text-amber-700">{e}</p>)}
          </div>
        )}
        <button className={bouton} disabled={!f.debut || !f.fin || !!sim?.erreurs.length} onClick={() => void envoyer()}>Envoyer la demande</button>
      </section>

      {aValider.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
          <h2 className="mb-3 font-bold">À valider ({aValider.length})</h2>
          <div className="space-y-2">{aValider.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card p-3 text-sm">
              <span><b>{d.nom}</b> · {libelle(d.type)} · du {dateFr(d.debut)} au {dateFr(d.fin)} · <b>{d.jours} j</b>{d.motif ? ` · ${d.motif}` : ""}</span>
              <span className="flex gap-2"><button className={bouton} onClick={() => void decider(d.id, "VALIDER")}>Valider</button><button className={boutonSec} onClick={() => void decider(d.id, "REFUSER")}>Refuser</button></span>
            </div>
          ))}</div>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Planning de l&apos;équipe</h2>
          <div className="flex items-center gap-2 text-sm">
            <select className={champ} value={mois} onChange={(e) => setMois(Number(e.target.value))}>{MOIS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
            <select className={champ} value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>{[annee - 1, annee, annee + 1].map((a) => <option key={a}>{a}</option>)}</select>
          </div>
        </div>
        <div className="overflow-x-auto"><table className="text-xs">
          <thead><tr><th className="sticky left-0 bg-card p-1 text-left">Collaborateur</th>{jours.map((j) => <th key={j.getTime()} className={`w-6 p-1 text-center font-normal ${j.getUTCDay() === 0 ? "text-muted-foreground/50" : ""} ${bloque(j) ? "bg-red-50" : ""}`}>{j.getUTCDate()}</th>)}</tr></thead>
          <tbody>{l.personnel.map((u) => (
            <tr key={u.id} className="border-t border-border">
              <td className="sticky left-0 whitespace-nowrap bg-card p-1 pr-3 font-semibold">{u.nom}</td>
              {jours.map((j) => {
                const iso = j.toISOString().slice(0, 10);
                const d = actives.find((x) => x.userId === u.id && x.debut.slice(0, 10) <= iso && x.fin.slice(0, 10) >= iso);
                return <td key={iso} title={d ? `${libelle(d.type)} (${STATUTS[d.statut]})` : ""} className={`h-6 w-6 border-l border-border/40 ${d ? (d.statut === "VALIDEE" ? "bg-emerald-400" : "bg-amber-300") : j.getUTCDay() === 0 ? "bg-muted/40" : ""}`} />;
              })}
            </tr>
          ))}</tbody>
        </table></div>
        <p className="mt-2 text-xs text-muted-foreground">Vert : validé · orange : en attente · fond rouge : période bloquée par le cabinet.</p>
      </section>

      <section className="rounded-2xl border border-border bg-card">
        <h2 className="p-4 pb-0 font-bold">{l.peutValider ? "Toutes les demandes" : "Mes demandes"} {annee}</h2>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Collaborateur</th><th className="p-3">Type</th><th className="p-3">Période</th><th className="p-3 text-right">Jours</th><th className="p-3">Statut</th><th className="p-3" /></tr></thead>
          <tbody>{(l.peutValider ? l.demandes : mesDemandes).map((d) => (
            <tr key={d.id} className="border-t border-border">
              <td className="p-3">{d.nom}</td><td className="p-3">{libelle(d.type)}</td><td className="p-3">{dateFr(d.debut)} → {dateFr(d.fin)}</td><td className="p-3 text-right">{d.jours}</td>
              <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${PASTILLE[d.statut]}`}>{STATUTS[d.statut] ?? d.statut}</span>{d.commentaire ? <span className="block text-xs text-muted-foreground">{d.commentaire}</span> : null}</td>
              <td className="p-3">{["DEMANDEE", "VALIDEE"].includes(d.statut) && (d.userId === l.moi || l.direction) && <button className="text-xs font-bold text-red-700" onClick={() => void decider(d.id, "ANNULER")}>Annuler</button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </main>
  );
}
