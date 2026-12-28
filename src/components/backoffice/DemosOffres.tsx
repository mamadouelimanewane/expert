"use client";

import { useCallback, useEffect, useState } from "react";
import { confirmer } from "@/components/ui/Confirmation";

type Demo = { id: string; offre: "GRATUIT" | "PRO" | "GOLD"; type: "CABINET" | "ENTREPRISE"; nom: string; installe: boolean; clients?: number; ecritures?: number; utilisateurs?: number; misAJour?: string; presentateur?: { email: string; isActive: boolean } | null };
type Resultat = { lien?: string; email?: string; erreur?: string; ecritures?: number };
const LIB = { GRATUIT: "Gratuit", PRO: "Pro", GOLD: "Gold" } as const;
const CONTENU: Record<string, string> = {
  GRATUIT: "Cabinet : 1 utilisateur, 3 dossiers (boulangerie, atelier, école).",
  GRATUIT_ENTREPRISE: "Entreprise : un atelier de couture qui tient lui-même sa comptabilité.",
  PRO: "Cabinet : équipe de 5, 7 dossiers dont une ONG et une SCI, paie, missions, factures.",
  PRO_ENTREPRISE: "Entreprise : une société de services numériques, sa comptabilité et la paie de ses 4 salariés.",
  GOLD: "Cabinet : équipe de 10, 20 dossiers dont secteur public, GIE, coopérative, agents IA.",
  GOLD_ENTREPRISE: "Entreprise : un groupe de 3 sociétés (agro-industrie, pêche, négoce) suivi en multisociété.",
};
// Adresse dérivée d'une adresse de base : nom+demo-pro-cabinet@domaine (les messageries courantes la livrent à « nom@domaine »).
const derivee = (base: string, d: Demo) => { const [n, dom] = base.trim().split("@"); return n && dom ? `${n}+demo-${d.offre.toLowerCase()}-${d.type.toLowerCase()}@${dom}` : ""; };

/** Six sociétés témoins : un cabinet et une entreprise par offre, installables et remises à zéro séparément. */
export function DemosOffres() {
  const [demos, setDemos] = useState<Demo[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [base, setBase] = useState("");
  const [occupe, setOccupe] = useState<string | null>(null);
  const [res, setRes] = useState<Record<string, Resultat>>({});
  const charger = useCallback(async () => { const r = await fetch("/api/admin/demo"); if (r.ok) setDemos((await r.json()).demos ?? []); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const adresse = (d: Demo) => emails[d.id] || d.presentateur?.email || (base ? derivee(base, d) : "");
  const installerUne = async (d: Demo): Promise<Resultat> => {
    const r = await fetch("/api/admin/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: d.id, email: adresse(d) }) });
    const x = await r.json().catch(() => ({}));
    return r.ok ? { lien: x.lienPresentateur, email: x.presentateur, ecritures: x.ecrituresJournal } : { erreur: x.error ?? "Installation impossible." };
  };
  const installer = async (d: Demo) => {
    if (d.installe && !(await confirmer(`Remettre à zéro « ${d.nom} » ? Ses données (et seulement elles) seront effacées puis recréées.`))) return;
    setOccupe(d.id); const r = await installerUne(d); setRes((x) => ({ ...x, [d.id]: r })); setOccupe(null); void charger();
  };
  const toutInstaller = async () => {
    if (!(await confirmer("Installer (ou remettre à zéro) les six sociétés témoins ? Comptez 5 à 10 minutes."))) return;
    for (const d of demos) { if (!adresse(d)) continue; setOccupe(d.id); const r = await installerUne(d); setRes((x) => ({ ...x, [d.id]: r })); }
    setOccupe(null); void charger();
  };
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-white p-4 flex flex-wrap gap-3 items-end text-sm">
        <label className="flex-1 min-w-64">Adresse de base pour les comptes de présentation<br /><input type="email" className="w-full border rounded px-2 py-1" placeholder="vous@votre-domaine.sn" value={base} onChange={(e) => setBase(e.target.value)} /></label>
        <button disabled={!!occupe || !demos.every((d) => adresse(d))} onClick={toutInstaller} className="rounded-lg bg-emerald-700 text-white px-4 py-2 disabled:opacity-50">Installer les six</button>
        <p className="w-full text-xs text-slate-500">Chaque démonstration reçoit une adresse dérivée (par exemple vous+demo-pro-cabinet@votre-domaine.sn), que Gmail, Outlook et la plupart des messageries livrent dans votre boîte habituelle. Vous pouvez aussi saisir une adresse différente sur chaque carte.</p>
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(["GRATUIT", "PRO", "GOLD"] as const).flatMap((o) => demos.filter((d) => d.offre === o)).map((d) => (
          <div key={d.id} className={`rounded-xl border p-4 space-y-2 bg-white ${d.offre === "GOLD" ? "border-amber-400" : d.offre === "PRO" ? "border-emerald-500" : "border-slate-300"}`}>
            <h3 className="font-bold">{LIB[d.offre]} · {d.type === "CABINET" ? "cabinet comptable" : "entreprise"}</h3>
            <p className="text-xs text-slate-600">{d.nom}</p>
            <p className="text-xs">{CONTENU[d.id]}</p>
            <p className="text-sm">{d.installe ? `Installée : ${d.clients} dossier(s), ${d.ecritures} écritures, ${d.utilisateurs} compte(s)${d.misAJour ? ` — ${new Date(d.misAJour).toLocaleDateString("fr-FR")}` : ""}` : "Pas encore installée."}</p>
            {d.presentateur && <p className="text-xs">Compte de présentation : {d.presentateur.email} {d.presentateur.isActive ? "(actif)" : "(mot de passe à définir)"}</p>}
            <input type="email" className="w-full border rounded px-2 py-1 text-sm" placeholder={adresse(d) || "adresse dédiée à cette démonstration"} value={emails[d.id] ?? ""} onChange={(e) => setEmails({ ...emails, [d.id]: e.target.value })} />
            <button disabled={!!occupe || !adresse(d)} onClick={() => installer(d)} className="w-full rounded-lg bg-slate-800 text-white text-sm py-2 disabled:opacity-50">{occupe === d.id ? "Installation… (1 à 2 minutes)" : d.installe ? "Remettre à zéro" : "Installer"}</button>
            {res[d.id]?.erreur && <p className="text-xs text-red-700">{res[d.id].erreur}</p>}
            {res[d.id]?.lien && <div className="text-xs bg-emerald-50 rounded p-2"><p>Prête ({res[d.id].ecritures} écritures au journal). Lien pour choisir le mot de passe de {res[d.id].email} (7 jours, une fois) :</p><code className="block break-all mt-1">{res[d.id].lien}</code></div>}
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">Chaque société témoin est un compte séparé et entièrement fictif. Le mot de passe se choisit par le lien et n&apos;est jamais transmis ; les comptes d&apos;équipe fictifs n&apos;ont pas de mot de passe connu.</p>
    </div>
  );
}
