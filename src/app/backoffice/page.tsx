"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminAbonnements } from "@/components/saas/AdminAbonnements";
import { DemosOffres } from "@/components/backoffice/DemosOffres";

type Synthese = { indicateurs: { cabinets: number; parOffre: { GRATUIT: number; PRO: number; GOLD: number }; mrr: number; arr: number; essais: number; essaisQuiExpirent: number; enRetard: number; nouveaux30j: number; tauxConversion: number }; paiements: Record<string, { nombre: number; montant: number }>; encaisse30j: number; demandesEssai: number; erreurs7j: number; creditsIAMois: number; utilisateurs: number; dossiers: number; demos: number };
type Cabinet = { id: string; nom: string; raisonSociale: string | null; email: string | null; pays: string; offre: string; statut: string; trialExpiresAt: string | null; abonnementFin: string | null; periodicite: string | null; maxCollaborateurs: number; ordreVerifie: boolean; ordreDemandeAt: string | null; numeroOrdre: string | null; createdAt: string; demo: boolean; utilisateurs: number; dossiers: number; creditsIAMois: number; limites: { utilisateurs: number; dossiers: number } };
const ONGLETS = ["Synthèse", "Cabinets", "Paiements", "Démonstrations", "Journal", "Configuration"] as const;
const xof = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} XOF`;
const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");
const STATUT: Record<string, string> = { TRIAL: "essai", ACTIVE: "actif", PAST_DUE: "en retard", CANCELLED: "suspendu" };

export default function BackOffice() {
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]>("Synthèse");
  const [erreur, setErreur] = useState<string | null>(null);
  const [s, setS] = useState<Synthese | null>(null);
  const [cabinets, setCabinets] = useState<Cabinet[]>([]);
  const [q, setQ] = useState("");
  const [journal, setJournal] = useState<{ id: string; cabinet: string | null; action: string; details: string | null; createdAt: string }[]>([]);
  const [config, setConfig] = useState<{ cle: string; ok: boolean; detail: string }[]>([]);
  const [msg, setMsg] = useState("");
  const lire = useCallback(async (vue: string, extra = "") => { const r = await fetch(`/api/backoffice?vue=${vue}${extra}`); const d = await r.json().catch(() => ({})); if (!r.ok) { setErreur(d.error ?? "Accès refusé."); return null; } setErreur(null); return d; }, []);
  useEffect(() => {
    if (onglet === "Synthèse") void lire("synthese").then((d) => d && setS(d));
    if (onglet === "Journal") void lire("journal").then((d) => d && setJournal(d.journal));
    if (onglet === "Configuration") void lire("config").then((d) => d && setConfig(d.configuration));
  }, [onglet, lire]);
  const chargerCabinets = useCallback(() => void lire("cabinets", `&q=${encodeURIComponent(q)}`).then((d) => d && setCabinets(d.cabinets)), [lire, q]);
  useEffect(() => { if (onglet === "Cabinets") { const t = setTimeout(chargerCabinets, 300); return () => clearTimeout(t); } }, [onglet, chargerCabinets]);
  const agir = async (corps: object) => { const r = await fetch("/api/backoffice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); const d = await r.json().catch(() => ({})); setMsg(r.ok ? d.message : d.error ?? "Erreur."); chargerCabinets(); };
  const tuile = (titre: string, valeur: string | number, sous?: string) => <div className="rounded-xl border bg-white p-4"><div className="text-xs text-slate-500">{titre}</div><div className="text-2xl font-bold">{valeur}</div>{sous && <div className="text-xs text-slate-500">{sous}</div>}</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#0f2f2a] text-white px-6 py-5"><h1 className="text-xl font-bold" style={{ color: "#fff" }}>Back-office Cabinet 360</h1><p className="text-sm text-emerald-200">Gestion de la plateforme : cabinets, offres, paiements Versus, démonstrations, configuration.</p></header>
      <nav className="flex flex-wrap gap-1 px-6 border-b bg-white">{ONGLETS.map((o) => <button key={o} onClick={() => setOnglet(o)} className={`px-3 py-2 text-sm ${onglet === o ? "border-b-2 border-emerald-600 font-semibold text-emerald-700" : "text-slate-600"}`}>{o}</button>)}
        <span className="ml-auto flex gap-3 items-center text-xs"><a className="underline" href="/admin/prospects">Prospects et demandes d&apos;essai</a><a className="underline" href="/admin/erreurs">Erreurs</a><a className="underline" href="/admin/saas">Ancien tableau SaaS</a></span></nav>
      <main className="p-6 space-y-4 max-w-7xl mx-auto">
        {erreur && <p className="rounded bg-red-50 text-red-800 p-3 text-sm">{erreur}</p>}
        {msg && <p className="rounded bg-slate-100 p-2 text-sm">{msg}</p>}

        {onglet === "Synthèse" && s && <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {tuile("Revenu mensuel récurrent", xof(s.indicateurs.mrr), `${xof(s.indicateurs.arr)} sur un an`)}
            {tuile("Encaissé (30 jours)", xof(s.encaisse30j), `${s.paiements.PAYE?.nombre ?? 0} paiement(s) Versus au total`)}
            {tuile("Cabinets", s.indicateurs.cabinets, `${s.indicateurs.nouveaux30j} nouveau(x) en 30 jours · ${s.demos} démo(s) à part`)}
            {tuile("Taux de conversion", `${s.indicateurs.tauxConversion} %`, "cabinets en Pro ou Gold")}
            {tuile("Gratuit", s.indicateurs.parOffre.GRATUIT)}{tuile("Pro", s.indicateurs.parOffre.PRO)}{tuile("Gold", s.indicateurs.parOffre.GOLD)}
            {tuile("Essais en cours", s.indicateurs.essais, `${s.indicateurs.essaisQuiExpirent} expirent sous 7 jours`)}
            {tuile("Abonnements en retard", s.indicateurs.enRetard)}{tuile("Paiements en attente", s.paiements.EN_ATTENTE?.nombre ?? 0)}
            {tuile("Demandes d'essai à traiter", s.demandesEssai)}{tuile("Erreurs (7 jours)", s.erreurs7j)}
            {tuile("Utilisateurs actifs", s.utilisateurs)}{tuile("Dossiers actifs", s.dossiers)}{tuile("Crédits IA du mois", s.creditsIAMois.toLocaleString("fr-FR"))}
          </div>
          <p className="text-xs text-slate-500">Le revenu récurrent compte les abonnements Pro et Gold actifs et payés jusqu&apos;à une date future, au prix mensuel par utilisateur ; les démonstrations sont exclues.</p>
        </>}

        {onglet === "Cabinets" && <>
          <input className="border rounded px-3 py-1.5 text-sm w-80" placeholder="Rechercher un cabinet (nom, raison sociale, e-mail)" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-xs"><thead><tr className="text-left text-slate-500 bg-slate-50"><th className="p-2">Cabinet</th><th>Offre</th><th>Statut</th><th>Utilisateurs</th><th>Dossiers</th><th>Échéance</th><th>IA du mois</th><th>Ordre</th><th>Actions</th></tr></thead>
            <tbody>{cabinets.map((c) => <tr key={c.id} className="border-t align-top"><td className="p-2"><div className="font-semibold">{c.raisonSociale || c.nom}{c.demo && <span className="ml-1 text-[10px] bg-sky-100 text-sky-800 rounded px-1">démo</span>}</div><div className="text-slate-500">{c.email ?? ""} · {c.pays} · créé le {dt(c.createdAt)}</div></td>
              <td><select className="border rounded px-1" value={c.offre} onChange={(e) => { const mois = e.target.value === "GRATUIT" ? 0 : Number(prompt("Durée offerte en mois (0 = sans changer l'échéance) :", "1") ?? "0"); void agir({ action: "offre", cabinetId: c.id, offre: e.target.value, mois: Number.isFinite(mois) ? mois : 0 }); }}><option value="GRATUIT">Gratuit</option><option value="PRO">Pro</option><option value="GOLD">Gold</option></select></td>
              <td>{STATUT[c.statut] ?? c.statut}{c.statut === "TRIAL" && <div className="text-slate-500">jusqu&apos;au {dt(c.trialExpiresAt)}</div>}</td>
              <td className={c.utilisateurs > c.limites.utilisateurs ? "text-red-700" : ""}>{c.utilisateurs} / {c.limites.utilisateurs >= 100000 ? "∞" : c.limites.utilisateurs}</td>
              <td className={c.dossiers > c.limites.dossiers ? "text-red-700" : ""}>{c.dossiers} / {c.limites.dossiers >= 100000 ? "∞" : c.limites.dossiers}</td>
              <td>{dt(c.abonnementFin)}{c.periodicite && <div className="text-slate-500">{c.periodicite.toLowerCase()}</div>}</td>
              <td>{c.creditsIAMois.toLocaleString("fr-FR")}</td>
              <td>{c.ordreVerifie ? "vérifié" : c.ordreDemandeAt ? <button className="underline text-emerald-700" onClick={() => agir({ action: "ordre", cabinetId: c.id, verifie: true })}>vérifier n° {c.numeroOrdre}</button> : "—"}</td>
              <td className="space-x-2 whitespace-nowrap"><button className="underline" onClick={() => { const j = Number(prompt("Prolonger l'essai de combien de jours ?", "14")); if (j > 0) void agir({ action: "essai", cabinetId: c.id, jours: j }); }}>essai +</button>{c.statut === "CANCELLED" ? <button className="underline text-emerald-700" onClick={() => agir({ action: "statut", cabinetId: c.id, statut: "ACTIVE" })}>réactiver</button> : <button className="underline text-red-600" onClick={() => { if (confirm(`Suspendre ${c.nom} ? Ses utilisateurs n'auront plus accès ; aucune donnée n'est supprimée.`)) void agir({ action: "statut", cabinetId: c.id, statut: "CANCELLED" }); }}>suspendre</button>}</td></tr>)}</tbody></table></div>
          <p className="text-xs text-slate-500">Un changement d&apos;offre manuel (geste commercial, paiement reçu hors ligne) est inscrit au journal. Les paiements en ligne activent l&apos;offre automatiquement après confirmation par Versus.</p>
        </>}

        {onglet === "Paiements" && <AdminAbonnements />}
        {onglet === "Démonstrations" && <DemosOffres />}
        {onglet === "Journal" && <div className="rounded border bg-white"><table className="w-full text-xs"><thead><tr className="text-left text-slate-500 bg-slate-50"><th className="p-2">Date</th><th>Cabinet</th><th>Action</th><th>Détail</th></tr></thead><tbody>{journal.map((l) => <tr key={l.id} className="border-t"><td className="p-2 whitespace-nowrap">{new Date(l.createdAt).toLocaleString("fr-FR")}</td><td>{l.cabinet ?? "—"}</td><td>{l.action}</td><td>{l.details}</td></tr>)}{!journal.length && <tr><td colSpan={4} className="p-3 text-slate-500">Rien pour l&apos;instant.</td></tr>}</tbody></table></div>}
        {onglet === "Configuration" && <div className="rounded border bg-white"><table className="w-full text-sm"><tbody>{config.map((c) => <tr key={c.cle} className="border-t"><td className="p-2">{c.ok ? "✅" : "⚠️"} {c.cle}</td><td className="text-xs text-slate-500">{c.detail}</td></tr>)}</tbody></table><p className="text-xs text-slate-500 p-2">Seule la présence des réglages est affichée, jamais leur valeur. Ils se modifient dans les variables d&apos;environnement de Vercel.</p></div>}
      </main>
    </div>
  );
}
