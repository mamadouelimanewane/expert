"use client";

import { useCallback, useEffect, useState } from "react";
import { appeler, dt, dth } from "./outils";
import { confirmer } from "@/components/ui/Confirmation";

type Alerte = { id: string; type: string; gravite: string; message: string; createdAt: string; traiteeLe: string | null; traiteePar: string | null; cabinet: string | null };
type D = {
  alertes: Alerte[];
  connexions: { h24: Record<string, number>; j7: Record<string, number>; verrous: number };
  doubleAuth: { taux: number; parCabinet: { id: string; nom: string; comptes: number; avec2fa: number; obligatoire: boolean; listeIp: number }[] };
  controles: { id: string; type: string; statut: string; resume: string; createdAt: string; details: { anomalies?: { modele: string; type: string; nombre: number }[] } | null }[];
  monCompte?: { isole: boolean; cabinet: string | null; doubleAuth: boolean };
  inactifs: { id: string; firstName: string; lastName: string; email: string; role: string; lastLoginAt: string | null; createdAt: string; cabinet: string }[];
};
type J = { lignes: { id: string; createdAt: string; operateur: string; action: string; details: string }[]; verification: { ok: boolean; lignes: number; ligneRompue: { date: string; action: string } | null } };

export function OngletSecurite() {
  const [d, setD] = useState<D | null>(null);
  const [j, setJ] = useState<J | null>(null);
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(async () => { const r = await appeler<D>("/api/backoffice/securite"); if (r.ok) setD(r.d); else setMsg(r.d.error ?? "Accès refusé."); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { setOccupe(true); const r = await appeler("/api/backoffice/securite", corps); setOccupe(false); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); };
  if (!d) return <p className="text-sm">{msg || "Chargement…"}</p>;
  const ouvertes = d.alertes.filter((a) => !a.traiteeLe);
  const c = (k: string, p: "h24" | "j7") => d.connexions[p][k] ?? 0;
  const dernier = (t: string) => d.controles.find((x) => x.type === t);
  const clois = dernier("CLOISONNEMENT");
  return (
    <div className="space-y-4 text-sm">
      {msg && <p className="rounded bg-slate-100 p-2">{msg}</p>}
      {d.monCompte && (!d.monCompte.isole || !d.monCompte.doubleAuth) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
          <b>Votre compte opérateur</b>
          {!d.monCompte.isole && (
            <p className="mt-1">Il se trouve dans le cabinet « {d.monCompte.cabinet ?? "—"} ». Pendant la phase de test, n&apos;importe qui peut entrer dans le cabinet de démonstration et y gérer les comptes : placez le vôtre dans le cabinet Plateforme, réservé aux opérateurs. Vous devrez vous reconnecter.{" "}
              <button disabled={occupe} className="ml-1 rounded border border-amber-400 bg-white px-2 py-1" onClick={async () => { if ((await confirmer("Déplacer votre compte dans le cabinet Plateforme ? Vous serez déconnecté et devrez vous reconnecter."))) void agir({ action: "isolerOperateur" }); }}>Déplacer mon compte dans le cabinet Plateforme</button>
            </p>
          )}
          {!d.monCompte.doubleAuth && <p className="mt-1">La double authentification n&apos;est pas activée sur votre compte : <a className="underline" href="/settings/double-authentification">l&apos;activer</a>.</p>}
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Alertes ouvertes", ouvertes.length, ouvertes.some((a) => a.gravite === "CRITIQUE") ? "dont critiques" : ""],
          ["Connexions (24 h)", c("CONNEXION", "h24"), `${c("CONNEXION", "j7")} sur 7 jours`],
          ["Échecs (24 h)", c("ECHEC", "h24") + c("2FA_ECHEC", "h24"), `${c("ECHEC", "j7") + c("2FA_ECHEC", "j7")} sur 7 jours`],
          ["Comptes verrouillés", d.connexions.verrous, "en ce moment"],
          ["Double authentification", `${d.doubleAuth.taux} %`, "des comptes actifs"],
          ["Aspirateurs piégés (7 j)", c("ASPIRATION_PIEGE", "j7"), "robots ayant suivi le lien piège"],
        ].map(([t, v, s]) => <div key={t as string} className="rounded-xl border bg-white p-3"><div className="text-xs text-slate-500">{t}</div><div className="text-2xl font-bold">{v}</div><div className="text-xs text-slate-500">{s}</div></div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={occupe} className="rounded border px-3 py-1.5" onClick={() => void agir({ action: "detecter" })}>Lancer les détections</button>
        <button disabled={occupe} className="rounded border px-3 py-1.5" onClick={() => { setMsg("Contrôle du cloisonnement en cours…"); void agir({ action: "cloisonnement" }); }}>Contrôler le cloisonnement des données</button>
        <button className="rounded border px-3 py-1.5" onClick={async () => { const r = await appeler<J>("/api/backoffice/securite?vue=journal"); if (r.ok) setJ(r.d); }}>Journal opérateur</button>
      </div>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Alertes</h3>
        <table className="w-full text-xs"><tbody>{d.alertes.map((a) => <tr key={a.id} className={`border-t ${!a.traiteeLe ? (a.gravite === "CRITIQUE" ? "bg-red-50" : "bg-amber-50") : "text-slate-500"}`}><td className="p-1.5">{dth(a.createdAt)}</td><td>{a.gravite.toLowerCase()}</td><td>{a.type.toLowerCase().replace(/_/g, " ")}</td><td>{a.cabinet ?? ""}</td><td>{a.message}</td><td>{a.traiteeLe ? `traitée le ${dt(a.traiteeLe)} par ${a.traiteePar}` : <button className="underline" onClick={() => void agir({ action: "traiter", id: a.id })}>marquer traitée</button>}</td></tr>)}{!d.alertes.length && <tr><td className="text-slate-500">Aucune alerte.</td></tr>}</tbody></table>
      </section>

      <section className="rounded border bg-white p-4 space-y-1">
        <h3 className="font-semibold">Cloisonnement des données</h3>
        <p className="text-xs text-slate-600">Vérifié chaque nuit : chaque document d&apos;un cabinet doit porter un cabinet existant, et un document lié à un dossier doit appartenir au même cabinet que ce dossier.</p>
        {clois ? <p className={clois.statut === "OK" ? "text-emerald-700" : "text-red-700"}>{dth(clois.createdAt)} — {clois.resume}</p> : <p className="text-slate-500">Pas encore de contrôle.</p>}
        {clois?.details?.anomalies?.length ? <ul className="text-xs">{clois.details.anomalies.map((a, i) => <li key={i}>{a.modele} : {a.nombre} document(s) {a.type}</li>)}</ul> : null}
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Double authentification par cabinet</h3>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Cabinet</th><th>Comptes avec 2FA</th><th>Exigée pour tous</th><th>Liste d&apos;IP</th><th /></tr></thead>
          <tbody>{d.doubleAuth.parCabinet.map((x) => <tr key={x.id} className="border-t"><td className="py-1">{x.nom}</td><td className={x.avec2fa < x.comptes ? "text-amber-700" : "text-emerald-700"}>{x.avec2fa}/{x.comptes}</td><td>{x.obligatoire ? "oui" : "non"}</td><td>{x.listeIp ? `${x.listeIp} entrée(s)` : "—"}</td><td>{x.avec2fa < x.comptes && <button className="underline" onClick={() => void agir({ action: "relancer2fa", cabinetId: x.id })}>relancer</button>}</td></tr>)}</tbody></table>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-1 font-semibold">Revue des accès : comptes sans connexion depuis 90 jours</h3>
        <p className="mb-2 text-xs text-slate-600">À vérifier avec le cabinet (ancien collaborateur, compte oublié). La désactivation ferme aussi ses sessions ; le cabinet peut réactiver le compte.</p>
        <table className="w-full text-xs"><tbody>{d.inactifs.map((u) => <tr key={u.id} className="border-t"><td className="py-1">{u.firstName} {u.lastName}<div className="text-slate-500">{u.email}</div></td><td>{u.cabinet}</td><td>{u.role}</td><td>{u.lastLoginAt ? `dernière connexion le ${dt(u.lastLoginAt)}` : `jamais connecté (créé le ${dt(u.createdAt)})`}</td><td className="space-x-2 whitespace-nowrap"><button className="underline" onClick={() => void agir({ action: "deconnecter", userId: u.id })}>déconnecter</button><button className="underline text-red-700" onClick={async () => { if ((await confirmer(`Désactiver le compte ${u.email} ?`))) void agir({ action: "desactiver", userId: u.id }); }}>désactiver</button></td></tr>)}{!d.inactifs.length && <tr><td className="text-slate-500">Aucun compte inactif.</td></tr>}</tbody></table>
      </section>

      {j && <section className="rounded border bg-white p-4">
        <h3 className="mb-1 font-semibold">Journal opérateur</h3>
        <p className={`mb-2 text-xs ${j.verification.ok ? "text-emerald-700" : "text-red-700"}`}>{j.verification.ok ? `Chaîne intacte : ${j.verification.lignes} ligne(s) vérifiée(s), aucune modification ni suppression.` : `Chaîne rompue à la ligne du ${dth(j.verification.ligneRompue?.date)} (${j.verification.ligneRompue?.action}) : une ligne a été modifiée ou supprimée.`}</p>
        <ul className="max-h-96 space-y-0.5 overflow-auto text-xs">{j.lignes.map((l) => <li key={l.id}>{dth(l.createdAt)} — {l.operateur} — {l.action} — {l.details}</li>)}</ul>
      </section>}
    </div>
  );
}
