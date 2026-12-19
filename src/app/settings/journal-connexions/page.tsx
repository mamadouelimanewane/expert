"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, ShieldAlert, ShieldCheck } from "lucide-react";

type D = { resume: { connexions: number; echecs: number; verrouillages: number; codesSecours: number }; evenements: { id: string; type: string; adresse: string; ip: string | null; createdAt: string }[]; comptes: { id: string; nom: string; role: string; doubleAuth: boolean; derniereConnexion: string | null }[] };
const LIBELLES: Record<string, string> = { CONNEXION: "Connexion réussie", ECHEC: "Échec de connexion", VERROU: "Compte verrouillé (trop d'échecs)", "2FA_ECHEC": "Code de vérification faux", "2FA_ACTIVEE": "Double authentification activée", "2FA_DESACTIVEE": "Double authentification désactivée", CODE_SECOURS: "Code de secours utilisé", "2FA_REINITIALISEE": "Double authentification réinitialisée par l'administrateur", INVITATION_ENVOYEE: "Invitation envoyée", INVITATION_ACCEPTEE: "Invitation acceptée", MOT_DE_PASSE_CHANGE: "Mot de passe changé par lien" };
const ALERTE = new Set(["VERROU", "2FA_ECHEC", "2FA_DESACTIVEE", "CODE_SECOURS", "2FA_REINITIALISEE"]);

export default function JournalConnexionsPage() {
  const [d, setD] = useState<D | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { fetch("/api/securite/journal").then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setErreur(j.error); }).catch(() => setErreur("Erreur de chargement")); }, []);
  const sans2fa = d?.comptes.filter((c) => !c.doubleAuth) ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><History /> Journal des connexions</h1>
        <p className="page-subtitle">Les 30 derniers jours : connexions, échecs, verrouillages et double authentification des comptes du cabinet. Les adresses sont masquées dans le journal.</p>
      </div>
      {erreur && <p className="text-sm text-[#B91C1C]">{erreur}</p>}
      {d && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[["Connexions", d.resume.connexions], ["Échecs", d.resume.echecs], ["Verrouillages", d.resume.verrouillages], ["Codes de secours utilisés", d.resume.codesSecours]].map(([l, v]) => (
              <div key={l as string} className="apix-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold">{v}</p></div>
            ))}
          </div>
          <div className="apix-card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">{sans2fa.length ? <ShieldAlert size={18} className="text-[#B45309]" /> : <ShieldCheck size={18} className="text-[#065F46]" />} Double authentification par compte</h2>
            <p className="mb-3 text-sm text-muted-foreground">{sans2fa.length ? `${sans2fa.length} compte(s) sans double authentification. Demandez-leur de l'activer dans Paramètres › Double authentification.` : "Tous les comptes actifs l'ont activée."}</p>
            <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Collaborateur</th><th className="p-2">Rôle</th><th className="p-2">Double authentification</th><th className="p-2">Dernière connexion</th></tr></thead>
              <tbody>{d.comptes.map((c) => <tr key={c.id} className="border-b border-border"><td className="p-2">{c.nom}</td><td className="p-2">{c.role}</td><td className={`p-2 font-medium ${c.doubleAuth ? "text-[#065F46]" : "text-[#B45309]"}`}>{c.doubleAuth ? "Active" : "Non activée"}</td><td className="p-2">{c.derniereConnexion ? new Date(c.derniereConnexion).toLocaleString("fr-FR") : "—"}</td></tr>)}</tbody></table>
          </div>
          <div className="apix-card p-5">
            <h2 className="mb-3 font-semibold">Événements</h2>
            {d.evenements.length === 0 ? <p className="text-sm text-muted-foreground">Aucun événement sur la période. Pendant la phase de test, les connexions de démonstration ne sont pas journalisées.</p> : (
              <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Événement</th><th className="p-2">Compte</th><th className="p-2">Adresse IP</th></tr></thead>
                <tbody>{d.evenements.map((e) => <tr key={e.id} className={`border-b border-border ${ALERTE.has(e.type) ? "bg-amber-50" : ""}`}><td className="p-2">{new Date(e.createdAt).toLocaleString("fr-FR")}</td><td className="p-2">{LIBELLES[e.type] ?? e.type}</td><td className="p-2 font-mono text-xs">{e.adresse}</td><td className="p-2 font-mono text-xs">{e.ip ?? "—"}</td></tr>)}</tbody></table>
            )}
          </div>
          <p className="text-sm"><Link href="/settings/double-authentification" className="text-primary underline">Gérer ma double authentification</Link></p>
        </>
      )}
    </div>
  );
}
