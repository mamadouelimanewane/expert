"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminAbonnements } from "@/components/saas/AdminAbonnements";
import { DemosOffres } from "@/components/backoffice/DemosOffres";
import { OngletCommercial } from "@/components/backoffice/OngletCommercial";
import { OngletSupport } from "@/components/backoffice/OngletSupport";
import { OngletFacturation } from "@/components/backoffice/OngletFacturation";
import { OngletPlateforme } from "@/components/backoffice/OngletPlateforme";
import { OngletSecurite } from "@/components/backoffice/OngletSecurite";
import { OngletSauvegardes } from "@/components/backoffice/OngletSauvegardes";
import { confirmer } from "@/components/ui/Confirmation";

type Synthese = { indicateurs: { cabinets: number; parOffre: { GRATUIT: number; PRO: number; GOLD: number }; mrr: number; arr: number; essais: number; essaisQuiExpirent: number; enRetard: number; nouveaux30j: number; tauxConversion: number }; paiements: Record<string, { nombre: number; montant: number }>; encaisse30j: number; demandesEssai: number; erreurs7j: number; creditsIAMois: number; utilisateurs: number; dossiers: number; demos: number };
type Cabinet = { clotureDemandeeAt?: string | null; clotureMotif?: string | null; clotureLe?: string | null; slug?: string; id: string; nom: string; raisonSociale: string | null; email: string | null; pays: string; offre: string; statut: string; trialExpiresAt: string | null; abonnementFin: string | null; periodicite: string | null; maxCollaborateurs: number; ordreVerifie: boolean; ordreDemandeAt: string | null; numeroOrdre: string | null; createdAt: string; demo: boolean; utilisateurs: number; dossiers: number; creditsIAMois: number; limites: { utilisateurs: number; dossiers: number } };
type Fiche = {
  cabinet: { id: string; slug: string; nom: string; raisonSociale: string | null; email: string | null; phone: string | null; pays: string; offre: string; statut: string; plan: string; trialExpiresAt: string | null; abonnementFin: string | null; periodicite: string | null; maxCollaborateurs: number; createdAt: string; clotureDemandeeAt: string | null; clotureMotif: string | null; clotureLe: string | null; limites: { utilisateurs: number; dossiers: number }; demo: boolean };
  utilisateurs: { id: string; firstName: string; lastName: string; email: string; role: string; isActive: boolean; lastLoginAt: string | null; totpActif: boolean }[];
  paiements: { id: string; offre: string; periodicite: string; utilisateurs: number; montant: number; statut: string; numeroRecu: string | null; modeReglement: string | null; createdAt: string; periodeFin: string | null }[];
  journal: { id: string; action: string; details: string | null; createdAt: string }[];
  accesSupport?: boolean; diagnostic?: { fin: string; motif: string; documents: number; bulletins: number; dossiers: { nom: string; actif: boolean; brouillons: number; validees: number; derniere: string | null }[] } | null;
  iaParMois: Record<string, number>; dossiers: number; demandeEssai: { name: string; email: string; createdAt: string; message: string | null } | null; suppression: { possible: boolean; raison: string };
};
const ONGLETS = ["Synthèse", "Cabinets", "Paiements", "Commercial", "Support", "Sécurité", "Sauvegardes", "Plateforme", "Démonstrations", "Journal", "Configuration"] as const;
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
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const lire = useCallback(async (vue: string, extra = "") => { const r = await fetch(`/api/backoffice?vue=${vue}${extra}`); const d = await r.json().catch(() => ({})); if (!r.ok) { setErreur(d.error ?? "Accès refusé."); return null; } setErreur(null); return d; }, []);
  useEffect(() => {
    if (onglet === "Synthèse") void lire("synthese").then((d) => d && setS(d));
    if (onglet === "Journal") void lire("journal").then((d) => d && setJournal(d.journal));
    if (onglet === "Configuration") void lire("config").then((d) => d && setConfig(d.configuration));
  }, [onglet, lire]);
  const chargerCabinets = useCallback(() => void lire("cabinets", `&q=${encodeURIComponent(q)}`).then((d) => d && setCabinets(d.cabinets)), [lire, q]);
  useEffect(() => { if (onglet === "Cabinets") { const t = setTimeout(chargerCabinets, 300); return () => clearTimeout(t); } }, [onglet, chargerCabinets]);
  const ouvrirFiche = async (id: string) => { const d = await lire("fiche", `&id=${id}`); if (d) setFiche(d); };
  const agir = async (corps: object) => { const r = await fetch("/api/backoffice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); const d = await r.json().catch(() => ({})); setMsg(r.ok ? d.message : d.error ?? "Erreur."); chargerCabinets(); };
  const tuile = (titre: string, valeur: string | number, sous?: string) => <div className="rounded-xl border bg-white p-4"><div className="text-xs text-slate-500">{titre}</div><div className="text-2xl font-bold">{valeur}</div>{sous && <div className="text-xs text-slate-500">{sous}</div>}</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#0f2f2a] text-white px-6 py-5"><h1 className="text-xl font-bold" style={{ color: "#fff" }}>Back-office Cabinet 360</h1><p className="text-sm text-emerald-200">Gestion de la plateforme : cabinets, offres, paiements Versus, démonstrations, configuration.</p></header>
      <nav className="flex flex-wrap gap-1 px-6 border-b bg-white">{ONGLETS.map((o) => <button key={o} onClick={() => setOnglet(o)} className={`px-3 py-2 text-sm ${onglet === o ? "border-b-2 border-emerald-600 font-semibold text-emerald-700" : "text-slate-600"}`}>{o}</button>)}
        <span className="ml-auto flex gap-3 items-center text-xs"><a className="underline" href="/admin/prospects">Prospects et demandes d&apos;essai</a><a className="underline" href="/admin/erreurs">Erreurs</a></span></nav>
      <main className="p-6 space-y-4 max-w-7xl mx-auto">
        {erreur && <p className="rounded bg-red-50 text-red-800 p-3 text-sm">{erreur}</p>}
        {msg && <p className="rounded bg-slate-100 p-2 text-sm">{msg}</p>}
        {fiche && <section className="rounded-xl border bg-white p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-bold">{fiche.cabinet.raisonSociale || fiche.cabinet.nom} <span className="text-xs font-normal text-slate-500">({fiche.cabinet.slug})</span></h2><p className="text-slate-500">{fiche.cabinet.email ?? "—"} · {fiche.cabinet.phone ?? "—"} · {fiche.cabinet.pays} · créé le {dt(fiche.cabinet.createdAt)}</p></div><button className="underline" onClick={() => setFiche(null)}>Fermer</button></div>
          <p>Offre <b>{fiche.cabinet.offre}</b> · statut {STATUT[fiche.cabinet.statut] ?? fiche.cabinet.statut} · {fiche.cabinet.abonnementFin ? `payé jusqu'au ${dt(fiche.cabinet.abonnementFin)} (${(fiche.cabinet.periodicite ?? "").toLowerCase()})` : fiche.cabinet.trialExpiresAt ? `essai jusqu'au ${dt(fiche.cabinet.trialExpiresAt)}` : "sans échéance"} · {fiche.utilisateurs.filter((u) => u.isActive && u.role !== "CLIENT").length}/{fiche.cabinet.limites.utilisateurs >= 100000 ? "∞" : fiche.cabinet.limites.utilisateurs} utilisateurs · {fiche.dossiers}/{fiche.cabinet.limites.dossiers >= 100000 ? "∞" : fiche.cabinet.limites.dossiers} dossiers</p>
          {fiche.demandeEssai && <p className="text-slate-500">Demande d&apos;essai de {fiche.demandeEssai.name} ({fiche.demandeEssai.email}) le {dt(fiche.demandeEssai.createdAt)}{fiche.demandeEssai.message ? ` : « ${fiche.demandeEssai.message} »` : ""}</p>}
          {fiche.cabinet.clotureDemandeeAt && <p className="text-amber-800">Clôture demandée le {dt(fiche.cabinet.clotureDemandeeAt)}{fiche.cabinet.clotureMotif ? ` : ${fiche.cabinet.clotureMotif}` : ""}{fiche.cabinet.clotureLe ? ` · clôturé le ${dt(fiche.cabinet.clotureLe)}` : ""}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            <div><h3 className="font-semibold">Utilisateurs</h3><table className="w-full text-xs"><tbody>{fiche.utilisateurs.map((u) => <tr key={u.id} className="border-t"><td className="py-1">{u.firstName} {u.lastName}<div className="text-slate-500">{u.email}</div></td><td>{u.role}</td><td>{u.isActive ? "actif" : "inactif"}{u.totpActif ? " · 2FA" : ""}</td><td>{u.lastLoginAt ? dt(u.lastLoginAt) : "jamais connecté"}</td></tr>)}</tbody></table></div>
            <div><h3 className="font-semibold">Paiements</h3><table className="w-full text-xs"><tbody>{fiche.paiements.map((p) => <tr key={p.id} className="border-t"><td className="py-1">{dt(p.createdAt)}</td><td>{p.offre} {p.periodicite.toLowerCase()} · {p.utilisateurs} u.</td><td className="text-right">{xof(p.montant)}</td><td>{p.statut}{p.modeReglement && p.modeReglement !== "EN_LIGNE" ? ` (${p.modeReglement.toLowerCase()})` : ""}</td><td>{p.numeroRecu && <a className="underline" href={`/abonnement/recu/${p.id}`}>{p.numeroRecu}</a>}</td></tr>)}{!fiche.paiements.length && <tr><td className="text-slate-500">Aucun paiement.</td></tr>}</tbody></table>
              <h3 className="mt-3 font-semibold">Crédits IA par mois</h3><p className="text-xs">{Object.entries(fiche.iaParMois).sort().map(([m, v]) => `${m} : ${v.toLocaleString("fr-FR")}`).join(" · ") || "Aucune consommation sur 6 mois."}</p></div>
          </div>
          {fiche.diagnostic ? <div className="rounded border border-blue-200 bg-blue-50 p-3"><p className="font-semibold">Vue de diagnostic (accès du support accordé jusqu&apos;au {new Date(fiche.diagnostic.fin).toLocaleString("fr-FR")} : « {fiche.diagnostic.motif} »)</p><p className="text-xs">Lecture seule ; la consultation est inscrite au journal du cabinet. {fiche.diagnostic.documents} pièce(s), {fiche.diagnostic.bulletins} bulletin(s).</p><table className="mt-1 w-full text-xs"><tbody>{fiche.diagnostic.dossiers.map((x, i) => <tr key={i} className="border-t"><td className="py-0.5">{x.nom}{x.actif ? "" : " (inactif)"}</td><td>{x.validees} écritures validées</td><td>{x.brouillons} brouillons</td><td>{x.derniere ? `dernière au ${dt(x.derniere)}` : "aucune écriture"}</td></tr>)}</tbody></table></div> : <p className="text-xs text-slate-500">Contenu des dossiers non visible : le cabinet n&apos;a pas accordé d&apos;accès au support (Paramètres › Sécurité du cabinet).</p>}
          <div><h3 className="font-semibold">Journal</h3><ul className="text-xs space-y-0.5">{fiche.journal.map((l) => <li key={l.id}>{new Date(l.createdAt).toLocaleString("fr-FR")} — {l.action} — {l.details}</li>)}{!fiche.journal.length && <li className="text-slate-500">Aucune entrée.</li>}</ul></div>
          {fiche.cabinet.clotureLe && !fiche.cabinet.demo && <div className="rounded border border-red-200 bg-red-50 p-3"><p className="font-semibold text-red-800">Suppression définitive</p><p className="text-xs text-red-800">{fiche.suppression.possible ? "Toutes les données du cabinet (dossiers, écritures, pièces, comptes) seront effacées. Les reçus d'abonnement et le journal sont conservés. Action irréversible." : fiche.suppression.raison}</p>{fiche.suppression.possible && <button className="mt-2 rounded bg-red-700 px-3 py-1.5 text-white" onClick={async () => { const conf = prompt(`Action irréversible. Saisissez l'identifiant du cabinet (${fiche.cabinet.slug}) pour confirmer :`); if (!conf) return; await agir({ action: "supprimer", cabinetId: fiche.cabinet.id, confirmation: conf }); setFiche(null); }}>Supprimer définitivement</button>}</div>}
        </section>}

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
            <tbody>{cabinets.map((c) => <tr key={c.id} className="border-t align-top"><td className="p-2"><div className="font-semibold"><button className="underline text-left" onClick={() => void ouvrirFiche(c.id)}>{c.raisonSociale || c.nom}</button>{c.demo && <span className="ml-1 text-[10px] bg-sky-100 text-sky-800 rounded px-1">démo</span>}</div><div className="text-slate-500">{c.email ?? ""} · {c.pays} · créé le {dt(c.createdAt)}</div></td>
              <td><select className="border rounded px-1" value={c.offre} onChange={(e) => { const mois = e.target.value === "GRATUIT" ? 0 : Number(prompt("Durée offerte en mois (0 = sans changer l'échéance) :", "1") ?? "0"); void agir({ action: "offre", cabinetId: c.id, offre: e.target.value, mois: Number.isFinite(mois) ? mois : 0 }); }}><option value="GRATUIT">Gratuit</option><option value="PRO">Pro</option><option value="GOLD">Gold</option></select></td>
              <td>{STATUT[c.statut] ?? c.statut}{c.clotureLe ? <div className="text-red-700">clôturé le {dt(c.clotureLe)}</div> : c.clotureDemandeeAt ? <div className="text-amber-700">clôture demandée le {dt(c.clotureDemandeeAt)}</div> : null}{c.statut === "TRIAL" && <div className="text-slate-500">jusqu&apos;au {dt(c.trialExpiresAt)}</div>}</td>
              <td className={c.utilisateurs > c.limites.utilisateurs ? "text-red-700" : ""}>{c.utilisateurs} / {c.limites.utilisateurs >= 100000 ? "∞" : c.limites.utilisateurs}</td>
              <td className={c.dossiers > c.limites.dossiers ? "text-red-700" : ""}>{c.dossiers} / {c.limites.dossiers >= 100000 ? "∞" : c.limites.dossiers}</td>
              <td>{dt(c.abonnementFin)}{c.periodicite && <div className="text-slate-500">{c.periodicite.toLowerCase()}</div>}</td>
              <td>{c.creditsIAMois.toLocaleString("fr-FR")}</td>
              <td>{c.ordreVerifie ? "vérifié" : c.ordreDemandeAt ? <button className="underline text-emerald-700" onClick={() => agir({ action: "ordre", cabinetId: c.id, verifie: true })}>vérifier n° {c.numeroOrdre}</button> : "—"}</td>
              <td className="space-x-2 whitespace-nowrap"><button className="underline" onClick={() => { const j = Number(prompt("Prolonger l'essai de combien de jours ?", "14")); if (j > 0) void agir({ action: "essai", cabinetId: c.id, jours: j }); }}>essai +</button>{c.clotureDemandeeAt && !c.clotureLe && <button className="underline text-red-700" onClick={async () => { if ((await confirmer(`Clôturer ${c.nom} ? Plus personne ne pourra se connecter ; les données restent conservées 30 jours avant suppression possible.`))) void agir({ action: "cloturer", cabinetId: c.id }); }}>clôturer</button>}{c.clotureLe ? <button className="underline text-emerald-700" onClick={async () => { if ((await confirmer("Annuler la clôture et rouvrir le cabinet ?"))) void agir({ action: "rouvrir", cabinetId: c.id }); }}>rouvrir</button> : c.statut === "CANCELLED" ? <button className="underline text-emerald-700" onClick={() => agir({ action: "statut", cabinetId: c.id, statut: "ACTIVE" })}>réactiver</button> : <button className="underline text-red-600" onClick={async () => { if ((await confirmer(`Suspendre ${c.nom} ? Ses utilisateurs n'auront plus accès ; aucune donnée n'est supprimée.`))) void agir({ action: "statut", cabinetId: c.id, statut: "CANCELLED" }); }}>suspendre</button>}</td></tr>)}</tbody></table></div>
          <p className="text-xs text-slate-500">Un changement d&apos;offre manuel est un geste commercial sans paiement, inscrit au journal ; un règlement reçu hors ligne s&apos;enregistre dans l&apos;onglet Paiements (reçu émis). Les paiements en ligne activent l&apos;offre automatiquement après confirmation par Versus.</p>
        </>}

        {onglet === "Paiements" && <><AdminAbonnements /><OngletFacturation /></>}
        {onglet === "Support" && <OngletSupport />}
        {onglet === "Plateforme" && <OngletPlateforme />}
        {onglet === "Démonstrations" && <DemosOffres />}
        {onglet === "Commercial" && <OngletCommercial />}
        {onglet === "Sécurité" && <OngletSecurite />}
        {onglet === "Sauvegardes" && <OngletSauvegardes />}
        {onglet === "Journal" && <div className="rounded border bg-white"><table className="w-full text-xs"><thead><tr className="text-left text-slate-500 bg-slate-50"><th className="p-2">Date</th><th>Cabinet</th><th>Action</th><th>Détail</th></tr></thead><tbody>{journal.map((l) => <tr key={l.id} className="border-t"><td className="p-2 whitespace-nowrap">{new Date(l.createdAt).toLocaleString("fr-FR")}</td><td>{l.cabinet ?? "—"}</td><td>{l.action}</td><td>{l.details}</td></tr>)}{!journal.length && <tr><td colSpan={4} className="p-3 text-slate-500">Rien pour l&apos;instant.</td></tr>}</tbody></table></div>}
        {onglet === "Configuration" && <div className="rounded border bg-white"><table className="w-full text-sm"><tbody>{config.map((c) => <tr key={c.cle} className="border-t"><td className="p-2">{c.ok ? "✅" : "⚠️"} {c.cle}</td><td className="text-xs text-slate-500">{c.detail}</td></tr>)}</tbody></table><div className="p-2"><button className="rounded border px-3 py-1.5 text-sm" onClick={async () => { if (!(await confirmer("Créer en base les index déclarés dans le schéma ? (sans effet sur ceux qui existent déjà)"))) return; const r = await fetch("/api/admin/index-base", { method: "POST" }); const j = await r.json().catch(() => ({})); setMsg(r.ok ? `Index : ${j.crees} créés, ${j.existants} déjà présents, ${j.echecs?.length ?? 0} en échec.` : j.error ?? "Erreur."); }}>Créer les index de la base</button></div><p className="text-xs text-slate-500 p-2">Seule la présence des réglages est affichée, jamais leur valeur. Ils se modifient dans les variables d&apos;environnement de Vercel.</p></div>}
      </main>
    </div>
  );
}
