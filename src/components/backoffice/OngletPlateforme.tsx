"use client";

import { useEffect, useState } from "react";
import { appeler, dth, taille } from "./outils";

type D = {
  services: { nom: string; etat: "ok" | "attention" | "panne"; detail: string }[];
  statsBase: { taille: number; stockage: number; collections: number; index: number } | null;
  taches: { id: string; type: string; statut: string; resume: string; createdAt: string }[];
  maintenance: { active: boolean; message: string };
  indicateurs: { erreurs24: number; erreurs7: number; ticketsOuverts: number; sauvegarde: { niveau: string; heures: number | null } };
  volumes: { id: string; nom: string; plan: string; statut: string; utilisateurs: number; dossiers: number; documents: number; octets: number; ecritures: number }[];
  operateurs: { email: string; niveau: string; compte: boolean; actif: boolean; deuxFacteurs: boolean; derniereConnexion: string | null }[];
};
const PASTILLE = { ok: "bg-emerald-500", attention: "bg-amber-500", panne: "bg-red-600" };
const TYPE: Record<string, string> = { TACHE_QUOTIDIENNE: "Tâche quotidienne", TACHE_SAUVEGARDE: "Sauvegarde de nuit", CLOISONNEMENT: "Contrôle du cloisonnement", RESTAURATION: "Test de restauration" };

export function OngletPlateforme() {
  const [d, setD] = useState<D | null>(null);
  const [erreur, setErreur] = useState("");
  const [test, setTest] = useState("");
  useEffect(() => { void appeler<D>("/api/backoffice/plateforme").then((r) => (r.ok ? setD(r.d) : setErreur(r.d.error ?? "Erreur."))); }, []);
  if (!d) return <p className="text-sm">{erreur || "Chargement…"}</p>;
  const pannes = d.services.filter((s) => s.etat === "panne").length;
  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-2 md:grid-cols-5">{[
        ["Services", pannes ? `${pannes} en panne` : "opérationnels", `${d.services.filter((s) => s.etat === "attention").length} point(s) d'attention`],
        ["Erreurs de l'application", d.indicateurs.erreurs24, `${d.indicateurs.erreurs7} sur 7 jours`],
        ["Tickets ouverts", d.indicateurs.ticketsOuverts, "à traiter dans Support"],
        ["Sauvegarde", d.indicateurs.sauvegarde.heures === null ? "aucune" : `il y a ${d.indicateurs.sauvegarde.heures} h`, d.indicateurs.sauvegarde.niveau === "ok" ? "à jour" : "en retard"],
        ["Base de données", d.statsBase ? taille(d.statsBase.taille) : "—", d.statsBase ? `${taille(d.statsBase.stockage)} sur disque · ${d.statsBase.collections} collections` : ""],
      ].map(([t, v, s]) => <div key={t as string} className="rounded-xl border bg-white p-3"><div className="text-xs text-slate-500">{t}</div><div className="text-xl font-bold">{v}</div><div className="text-xs text-slate-500">{s}</div></div>)}</div>
      {d.maintenance.active && <p className="rounded bg-blue-50 p-2 text-blue-900">Maintenance en cours : les cabinets sont en lecture seule ({d.maintenance.message || "sans message"}).</p>}

      <section className="rounded border bg-white p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Santé des services</h3><button className="rounded border px-3 py-1 text-xs" onClick={async () => { setTest("Envoi…"); const r = await appeler("/api/backoffice/plateforme", { action: "testEmail" }); setTest(r.d.message ?? r.d.error ?? ""); }}>Envoyer un e-mail de test</button></div>
        {test && <p className="mb-2 rounded bg-slate-100 p-2 text-xs">{test}</p>}
        <ul className="space-y-1">{d.services.map((s) => <li key={s.nom} className="flex items-start gap-2"><span className={`mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${PASTILLE[s.etat]}`} /><span><b>{s.nom}</b> — {s.detail}</span></li>)}</ul>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Dernières exécutions des tâches automatiques</h3>
        <ul className="max-h-72 space-y-0.5 overflow-auto text-xs">{d.taches.map((t) => <li key={t.id}><span className={t.statut === "OK" ? "text-emerald-700" : "text-red-700"}>{t.statut}</span> — {dth(t.createdAt)} — {TYPE[t.type] ?? t.type} — {t.resume}</li>)}{!d.taches.length && <li className="text-slate-500">Aucune exécution enregistrée pour l&apos;instant.</li>}</ul>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Opérateurs de la plateforme</h3>
        <p className="mb-2 text-xs text-slate-600">Administrateurs (PLATEFORME_ADMINS) : tout le back-office. Support (PLATEFORME_SUPPORT) : consultation et traitement des tickets, sans action sur les abonnements, les données ni la configuration. La liste se modifie dans les variables d&apos;environnement Vercel.</p>
        <table className="w-full text-xs"><tbody>{d.operateurs.map((o) => <tr key={o.email} className="border-t"><td className="py-1">{o.email}</td><td>{o.niveau}</td><td className={!o.compte || !o.actif ? "text-red-700" : ""}>{o.compte ? (o.actif ? "compte actif" : "compte inactif") : "aucun compte avec cette adresse"}</td><td className={o.deuxFacteurs ? "text-emerald-700" : "text-red-700"}>{o.deuxFacteurs ? "2FA active" : "2FA non activée"}</td><td>{o.derniereConnexion ? `dernière connexion ${dth(o.derniereConnexion)}` : "—"}</td></tr>)}{!d.operateurs.length && <tr><td className="text-red-700">Aucun opérateur configuré.</td></tr>}</tbody></table>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Exports (CSV, administrateurs)</h3>
        <div className="flex flex-wrap gap-2">{[["cabinets", "Cabinets"], ["paiements", "Paiements"], ["utilisateurs", "Utilisateurs"], ["prospects", "Prospects"], ["tickets", "Tickets"]].map(([k, l]) => <a key={k} className="rounded border px-3 py-1 hover:bg-slate-50" href={`/api/backoffice/export?type=${k}`}>{l}</a>)}</div>
        <p className="mt-1 text-xs text-slate-500">Chaque export est inscrit au journal opérateur. Il contient des données personnelles : à conserver en lieu sûr.</p>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Volumes par cabinet</h3>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Cabinet</th><th>Offre</th><th>Utilisateurs</th><th>Dossiers</th><th>Écritures</th><th>Pièces</th><th>Taille des pièces</th></tr></thead>
          <tbody>{d.volumes.slice(0, 100).map((v) => <tr key={v.id} className="border-t"><td className="py-1">{v.nom}</td><td>{v.plan}{v.statut === "CANCELLED" ? " (clôturé)" : ""}</td><td>{v.utilisateurs}</td><td>{v.dossiers}</td><td>{v.ecritures.toLocaleString("fr-FR")}</td><td>{v.documents.toLocaleString("fr-FR")}</td><td>{taille(v.octets)}</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}
