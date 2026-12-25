"use client";

import { useCallback, useEffect, useState } from "react";

type Demo = { offre: "GRATUIT" | "PRO" | "GOLD"; nom: string; installe: boolean; clients?: number; ecritures?: number; utilisateurs?: number; misAJour?: string; presentateur?: { email: string; isActive: boolean } | null };
const LIB = { GRATUIT: "Gratuit", PRO: "Pro", GOLD: "Gold" } as const;
const CONTENU = { GRATUIT: "1 utilisateur, 3 dossiers (entreprenant, boulangerie, école), journal tenu sur l'année.", PRO: "Équipe de 5, 7 dossiers dont une ONG et une SCI, paie, missions, factures.", GOLD: "Équipe de 10, 20 dossiers dont secteur public, GIE, coopérative et entreprenant, agents IA." } as const;

/** Trois cabinets de démonstration, un par offre, installables et remis à zéro séparément. */
export function DemosOffres() {
  const [demos, setDemos] = useState<Demo[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [occupe, setOccupe] = useState<string | null>(null);
  const [res, setRes] = useState<Record<string, { lien?: string; email?: string; erreur?: string; ecritures?: number }>>({});
  const charger = useCallback(async () => { const r = await fetch("/api/admin/demo"); if (r.ok) setDemos((await r.json()).demos ?? []); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const installer = async (d: Demo) => {
    if (d.installe && !confirm(`Remettre à zéro la démonstration ${LIB[d.offre]} ? Ses données (et seulement elles) seront effacées puis recréées.`)) return;
    setOccupe(d.offre);
    const r = await fetch("/api/admin/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offre: d.offre, email: emails[d.offre] || d.presentateur?.email }) });
    const x = await r.json().catch(() => ({}));
    setRes({ ...res, [d.offre]: r.ok ? { lien: x.lienPresentateur, email: x.presentateur, ecritures: x.ecrituresJournal } : { erreur: x.error ?? "Installation impossible." } });
    setOccupe(null); void charger();
  };
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      {demos.map((d) => (
        <div key={d.offre} className={`rounded-xl border p-4 space-y-2 bg-white ${d.offre === "GOLD" ? "border-amber-400" : d.offre === "PRO" ? "border-emerald-500" : "border-slate-300"}`}>
          <h3 className="font-bold">Démo {LIB[d.offre]}</h3>
          <p className="text-xs text-slate-600">{d.nom}</p>
          <p className="text-xs">{CONTENU[d.offre]}</p>
          <p className="text-sm">{d.installe ? `Installée : ${d.clients} dossiers, ${d.ecritures} écritures, ${d.utilisateurs} comptes${d.misAJour ? ` — ${new Date(d.misAJour).toLocaleDateString("fr-FR")}` : ""}` : "Pas encore installée."}</p>
          {d.presentateur && <p className="text-xs">Compte de présentation : {d.presentateur.email} {d.presentateur.isActive ? "(actif)" : "(mot de passe à définir)"}</p>}
          <input type="email" className="w-full border rounded px-2 py-1 text-sm" placeholder={d.presentateur?.email ?? `demo-${d.offre.toLowerCase()}@votre-domaine.sn`} value={emails[d.offre] ?? ""} onChange={(e) => setEmails({ ...emails, [d.offre]: e.target.value })} />
          <button disabled={!!occupe || !(emails[d.offre] || d.presentateur?.email)} onClick={() => installer(d)} className="w-full rounded-lg bg-slate-800 text-white text-sm py-2 disabled:opacity-50">{occupe === d.offre ? "Installation… (1 à 2 minutes)" : d.installe ? "Remettre à zéro" : "Installer"}</button>
          {res[d.offre]?.erreur && <p className="text-xs text-red-700">{res[d.offre].erreur}</p>}
          {res[d.offre]?.lien && <div className="text-xs bg-emerald-50 rounded p-2"><p>Prête ({res[d.offre].ecritures} écritures au journal). Lien pour choisir le mot de passe de {res[d.offre].email} (7 jours, une fois) :</p><code className="block break-all mt-1">{res[d.offre].lien}</code></div>}
        </div>
      ))}
      <p className="lg:col-span-3 text-xs text-slate-500">Chaque démonstration est un cabinet séparé, entièrement fictif. Utilisez une adresse dédiée par démonstration, différente de votre compte habituel ; le mot de passe se choisit par le lien, il n&apos;est jamais transmis. Les comptes d&apos;équipe fictifs n&apos;ont pas de mot de passe connu.</p>
    </div>
  );
}
