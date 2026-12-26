"use client";

import { useCallback, useEffect, useState } from "react";
import { appeler, dt, dth, taille } from "./outils";

type S = { id: string; type: string; statut: string; destination: string; debut: string; fin: string | null; documents: number; octets: number; erreur: string | null; declencheePar: string | null; testeLe: string | null; testResultat: { ok?: boolean; ecarts?: string[]; restaurationReelle?: string } | null; conserverJusqua: string | null; collections: { nom: string; documents: number }[] };
type D = { etat: { niveau: "ok" | "retard" | "aucune"; heures: number | null }; configuration: { destinationSeparee: boolean; cleDediee: boolean; cle: string | null; cron: boolean }; sauvegardes: S[]; tests: { id: string; statut: string; resume: string; createdAt: string }[] };

export function OngletSauvegardes() {
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [rest, setRest] = useState({ sauvegardeId: "", cabinetId: "", collections: "" });
  const [apercu, setApercu] = useState<{ parCollection: { nom: string; dansSauvegarde: number; absents: number; restaures: number }[] } | null>(null);
  const charger = useCallback(async () => { const r = await appeler<D>("/api/backoffice/sauvegardes"); if (r.ok) setD(r.d); else setMsg(r.d.error ?? "Accès refusé."); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => {
    setOccupe(true); setMsg("Opération en cours : cela peut prendre quelques minutes…");
    const r = await appeler<{ resultat?: typeof apercu }>("/api/backoffice/sauvegardes", corps);
    setOccupe(false); setMsg(r.d.message ?? r.d.error ?? "");
    void charger();
    return r;
  };
  const restaurer = async (apercuSeul: boolean) => {
    const collections = rest.collections.split(",").map((s) => s.trim()).filter(Boolean);
    let confirmation: string | undefined;
    if (!apercuSeul) { confirmation = prompt("Les documents absents seront réinsérés (rien n'est écrasé). Saisissez l'identifiant (slug) du cabinet pour confirmer :") ?? undefined; if (!confirmation) return; }
    const r = await agir({ action: "restaurer", sauvegardeId: rest.sauvegardeId, cabinetId: rest.cabinetId, apercu: apercuSeul, confirmation, collections: collections.length ? collections : undefined });
    if (r.ok && r.d.resultat) setApercu(r.d.resultat);
  };
  if (!d) return <p className="text-sm">{msg || "Chargement…"}</p>;
  const couleur = d.etat.niveau === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800";
  const reussies = d.sauvegardes.filter((s) => s.statut === "REUSSIE");
  return (
    <div className="space-y-4 text-sm">
      {msg && <p className="rounded bg-slate-100 p-2">{msg}</p>}
      <div className={`rounded-xl p-4 ${couleur}`}>
        <p className="text-lg font-bold">{d.etat.niveau === "ok" ? `Dernière sauvegarde réussie il y a ${d.etat.heures} h` : d.etat.niveau === "retard" ? `Aucune sauvegarde réussie depuis ${d.etat.heures} h` : "Aucune sauvegarde réussie pour l'instant"}</p>
        <p>Sauvegarde automatique chaque nuit, chiffrée (AES-256). Quotidiennes gardées 30 jours, celle du 1er du mois gardée 12 mois. Test de restauration automatique le 2 de chaque mois.</p>
      </div>
      <div className="grid gap-2 md:grid-cols-4">
        {[
          ["Destination", d.configuration.destinationSeparee ? "Grappe séparée (BACKUP_DATABASE_URL)" : "Même grappe, base distincte : définissez BACKUP_DATABASE_URL pour une copie hors de la base principale"],
          ["Clé de chiffrement", d.configuration.cleDediee ? `Clé dédiée (${d.configuration.cle})` : `Dérivée du secret de session (${d.configuration.cle ?? "absente"}) : définissez BACKUP_ENCRYPTION_KEY et gardez-en une copie hors de Vercel`],
          ["Tâche planifiée", d.configuration.cron ? "Active (CRON_SECRET présent)" : "CRON_SECRET absent : la sauvegarde de nuit ne tourne pas"],
          ["Sauvegardes conservées", `${reussies.length} réussie(s)`],
        ].map(([t, v]) => <div key={t} className="rounded border bg-white p-3"><div className="text-xs text-slate-500">{t}</div><div>{v}</div></div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={occupe} className="rounded bg-slate-900 px-3 py-1.5 text-white disabled:opacity-50" onClick={() => void agir({ action: "lancer" })}>Lancer une sauvegarde maintenant</button>
        <button disabled={occupe || !reussies.length} className="rounded border px-3 py-1.5 disabled:opacity-50" onClick={() => void agir({ action: "tester" })}>Tester la restauration de la dernière</button>
      </div>
      <div className="rounded border bg-white"><table className="w-full text-xs"><thead><tr className="border-b text-left text-slate-500"><th className="p-2">Date</th><th>Type</th><th>Statut</th><th>Documents</th><th>Taille</th><th>Test</th><th>Gardée jusqu&apos;au</th></tr></thead>
        <tbody>{d.sauvegardes.map((s) => <tr key={s.id} className="border-b"><td className="p-2">{dth(s.debut)}<div className="text-slate-500">{s.declencheePar}</div></td><td>{s.type.toLowerCase()}</td><td className={s.statut === "REUSSIE" ? "text-emerald-700" : s.statut === "ECHEC" ? "text-red-700" : ""}>{s.statut.toLowerCase().replace("_", " ")}{s.erreur && <div className="text-red-700">{s.erreur}</div>}</td><td>{s.documents.toLocaleString("fr-FR")} ({s.collections.length} coll.)</td><td>{taille(s.octets)}</td><td>{s.testeLe ? <span className={s.testResultat?.ok ? "text-emerald-700" : "text-red-700"}>{s.testResultat?.ok ? "relue sans écart" : `${s.testResultat?.ecarts?.length ?? 0} écart(s)`} le {dt(s.testeLe)}</span> : s.statut === "REUSSIE" ? <button className="underline" disabled={occupe} onClick={() => void agir({ action: "tester", sauvegardeId: s.id })}>tester</button> : "—"}</td><td>{dt(s.conserverJusqua)}</td></tr>)}
          {!d.sauvegardes.length && <tr><td className="p-2 text-slate-500" colSpan={7}>Aucune sauvegarde.</td></tr>}</tbody></table></div>

      <section className="rounded border bg-white p-4 space-y-2">
        <h3 className="font-semibold">Restaurer un cabinet</h3>
        <p className="text-xs text-slate-600">Récupère les documents d&apos;un seul cabinet (dossier supprimé par erreur, cabinet effacé) depuis une sauvegarde, sans toucher aux autres cabinets. Seuls les documents absents aujourd&apos;hui sont réinsérés : rien n&apos;est jamais écrasé. Faites toujours l&apos;aperçu d&apos;abord.</p>
        <div className="flex flex-wrap gap-2">
          <select className="rounded border p-1" value={rest.sauvegardeId} onChange={(e) => setRest({ ...rest, sauvegardeId: e.target.value })}><option value="">Sauvegarde…</option>{reussies.map((s) => <option key={s.id} value={s.id}>{dth(s.debut)}</option>)}</select>
          <input className="w-64 rounded border p-1 font-mono" placeholder="Identifiant du cabinet (24 caractères)" value={rest.cabinetId} onChange={(e) => setRest({ ...rest, cabinetId: e.target.value.trim() })} />
          <input className="w-72 rounded border p-1" placeholder="Collections (facultatif, séparées par des virgules)" value={rest.collections} onChange={(e) => setRest({ ...rest, collections: e.target.value })} />
          <button disabled={occupe || !rest.sauvegardeId || !/^[a-f0-9]{24}$/i.test(rest.cabinetId)} className="rounded border px-3 py-1 disabled:opacity-50" onClick={() => void restaurer(true)}>Aperçu</button>
          <button disabled={occupe || !apercu} className="rounded bg-red-700 px-3 py-1 text-white disabled:opacity-50" onClick={() => void restaurer(false)}>Restaurer les documents absents</button>
        </div>
        {apercu && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Collection</th><th>Dans la sauvegarde</th><th>Absents aujourd&apos;hui</th><th>Restaurés</th></tr></thead><tbody>{apercu.parCollection.map((c) => <tr key={c.nom} className="border-t"><td className="py-1">{c.nom}</td><td>{c.dansSauvegarde}</td><td className={c.absents ? "font-semibold text-amber-700" : ""}>{c.absents}</td><td>{c.restaures}</td></tr>)}</tbody></table>}
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Historique des tests de restauration</h3>
        <ul className="space-y-1 text-xs">{d.tests.map((t) => <li key={t.id}><span className={t.statut === "OK" ? "text-emerald-700" : "text-red-700"}>{t.statut}</span> — {dth(t.createdAt)} — {t.resume}</li>)}{!d.tests.length && <li className="text-slate-500">Aucun test pour l&apos;instant.</li>}</ul>
      </section>
    </div>
  );
}
