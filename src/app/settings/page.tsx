"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Activity, Building, CreditCard, Cpu, Database, KeyRound, LayoutDashboard, LayoutList, LifeBuoy, Lock, ShieldCheck, User, Users } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Onglet = "apercu" | "compte" | "equipe" | "menu" | "journal" | "tout";
const ONGLETS: { id: Onglet; label: string; icone: typeof User; admin?: boolean }[] = [
  { id: "apercu", label: "Vue d'ensemble", icone: LayoutDashboard, admin: true },
  { id: "compte", label: "Mon compte", icone: User },
  { id: "equipe", label: "Équipe", icone: Users, admin: true },
  { id: "menu", label: "Personnalisation", icone: LayoutList, admin: true },
  { id: "journal", label: "Journal d'activité", icone: Activity, admin: true },
  { id: "tout", label: "Tous les réglages", icone: Building },
];
const dt = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");
const dth = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("fr-FR") : "—");
const taille = (o: number) => (o > 1e9 ? `${(o / 1e9).toFixed(1)} Go` : o > 1e6 ? `${(o / 1e6).toFixed(1)} Mo` : `${Math.round(o / 1e3)} ko`);
const ROLE: Record<string, string> = { ADMIN: "Administrateur", EXPERT: "Expert / associé", COLLABORATOR: "Collaborateur", ASSISTANT: "Assistant" };
async function appeler<T = Record<string, unknown>>(url: string, init?: { method?: string; corps?: object }): Promise<{ ok: boolean; d: T & { message?: string; error?: string } }> {
  const r = await fetch(url, init ? { method: init.method ?? "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.corps ?? {}) } : undefined);
  return { ok: r.ok, d: await r.json().catch(() => ({})) };
}

export default function ParametresPage() {
  const { data: session } = useSession();
  const estAdmin = (session?.user as { role?: string } | undefined)?.role === "ADMIN";
  const [onglet, setOnglet] = useState<Onglet | null>(null);
  const actif: Onglet = onglet ?? (estAdmin ? "apercu" : "compte");
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Administration de l&apos;espace</h1>
        <p className="page-subtitle">{estAdmin ? "Tout ce qui concerne votre cabinet : état de l'espace, équipe, sécurité, menu, journal, abonnement, données et intégrations." : "Votre compte, vos préférences et les réglages accessibles à votre rôle. Les réglages du cabinet sont gérés par son administrateur."}</p>
      </div>
      <nav className="flex flex-wrap gap-1.5">{ONGLETS.filter((o) => !o.admin || estAdmin).map((o) => <button key={o.id} onClick={() => { setOnglet(o.id); setMsg(""); }} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${actif === o.id ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:bg-muted/50"}`}><o.icone size={16} /> {o.label}</button>)}</nav>
      {msg && <p className="rounded-lg bg-muted/60 p-3 text-sm">{msg}</p>}
      {actif === "apercu" && estAdmin && <Apercu />}
      {actif === "compte" && <MonCompte setMsg={setMsg} />}
      {actif === "equipe" && estAdmin && <Equipe setMsg={setMsg} />}
      {actif === "menu" && estAdmin && <Personnalisation setMsg={setMsg} />}
      {actif === "journal" && estAdmin && <Journal />}
      {actif === "tout" && <TousLesReglages estAdmin={estAdmin} />}
    </div>
  );
}

type ApercuD = {
  cabinet: { nom: string; pays: string; offre: string; essai: boolean; statut: string; finEssai: string | null; abonnementFin: string | null; periodicite: string | null; creeLe: string; clotureDemandeeAt: string | null };
  utilisation: { utilisateurs: number; limiteUtilisateurs: number | null; dossiers: number; limiteDossiers: number | null; ecritures: number; documents: number; octets: number };
  credits: { solde: number; inclus: number; bonus: number; consommes: number; iaDesactivee: boolean } | null;
  securite: { avec2fa: number; comptes: number; deuxFacteursObligatoire: boolean; listeIp: number; accesSupport: { fin: string; motif: string } | null };
  ticketsOuverts: number;
  demarrage: { id: string; titre: string; fait: boolean; lien: string }[];
  activite: { id: string; action: string; entity: string; details: string | null; auteur: string; createdAt: string }[];
};

function Apercu() {
  const [d, setD] = useState<ApercuD | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { void appeler<ApercuD>("/api/cabinet/espace").then((r) => (r.ok ? setD(r.d) : setErreur(r.d.error ?? "Erreur."))); }, []);
  if (!d) return <p className="text-sm text-muted-foreground">{erreur || "Chargement…"}</p>;
  const OFFRE: Record<string, string> = { GRATUIT: "Gratuit", PRO: "Pro", GOLD: "Gold" };
  const reste = d.demarrage.filter((e) => !e.fait);
  const jauge = (n: number, max: number | null) => max ? <div className="mt-1 h-1.5 rounded bg-muted"><div className={`h-1.5 rounded ${n >= max ? "bg-red-500" : n / max > 0.8 ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></div> : null;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Link href="/abonnement" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Offre</p><p className="text-2xl font-bold">{OFFRE[d.cabinet.offre] ?? d.cabinet.offre}{d.cabinet.essai ? " (essai)" : ""}</p><p className="text-xs text-muted-foreground">{d.cabinet.essai ? `essai jusqu'au ${dt(d.cabinet.finEssai)}` : d.cabinet.abonnementFin ? `payé jusqu'au ${dt(d.cabinet.abonnementFin)}${d.cabinet.statut === "PAST_DUE" ? " — paiement en retard" : ""}` : "sans échéance"}</p></Link>
        <Link href="/settings/admin" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Utilisateurs actifs</p><p className="text-2xl font-bold">{d.utilisation.utilisateurs}{d.utilisation.limiteUtilisateurs ? ` / ${d.utilisation.limiteUtilisateurs}` : ""}</p>{jauge(d.utilisation.utilisateurs, d.utilisation.limiteUtilisateurs)}</Link>
        <Link href="/clients" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Dossiers actifs</p><p className="text-2xl font-bold">{d.utilisation.dossiers}{d.utilisation.limiteDossiers ? ` / ${d.utilisation.limiteDossiers}` : ""}</p>{jauge(d.utilisation.dossiers, d.utilisation.limiteDossiers)}<p className="text-xs text-muted-foreground">{d.utilisation.ecritures.toLocaleString("fr-FR")} écritures</p></Link>
        <Link href="/settings/ai" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Crédits IA du mois</p><p className="text-2xl font-bold">{d.credits ? (d.credits.iaDesactivee ? "IA désactivée" : d.credits.solde.toLocaleString("fr-FR")) : "—"}</p><p className="text-xs text-muted-foreground">{d.credits && !d.credits.iaDesactivee ? `${d.credits.consommes.toLocaleString("fr-FR")} consommés sur ${d.credits.inclus.toLocaleString("fr-FR")} inclus${d.credits.bonus ? ` + ${d.credits.bonus.toLocaleString("fr-FR")} achetés` : ""}` : ""}</p></Link>
        <Link href="/settings/securite-cabinet" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Double authentification</p><p className={`text-2xl font-bold ${d.securite.avec2fa < d.securite.comptes ? "text-amber-700" : "text-emerald-700"}`}>{d.securite.avec2fa} / {d.securite.comptes}</p><p className="text-xs text-muted-foreground">{d.securite.deuxFacteursObligatoire ? "exigée pour tous" : "exigée pour l'administrateur"}{d.securite.listeIp ? ` · accès limité à ${d.securite.listeIp} adresse(s)` : ""}</p></Link>
        <Link href="/settings/securite-cabinet" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Accès du support</p><p className="text-2xl font-bold">{d.securite.accesSupport ? "ouvert" : "fermé"}</p><p className="text-xs text-muted-foreground">{d.securite.accesSupport ? `jusqu'au ${dth(d.securite.accesSupport.fin)}` : "l'équipe ne voit pas vos dossiers"}</p></Link>
        <Link href="/aide/support" className="apix-card p-4 hover:bg-muted/30"><p className="text-xs text-muted-foreground">Demandes d&apos;assistance en cours</p><p className="text-2xl font-bold">{d.ticketsOuverts}</p></Link>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Pièces stockées</p><p className="text-2xl font-bold">{d.utilisation.documents.toLocaleString("fr-FR")}</p><p className="text-xs text-muted-foreground">{taille(d.utilisation.octets)}</p></div>
      </div>
      {d.cabinet.clotureDemandeeAt && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Clôture du cabinet demandée le {dt(d.cabinet.clotureDemandeeAt)}. Vous pouvez la retirer depuis la page Abonnement.</p>}
      <section className="apix-card p-5">
        <h2 className="mb-1 font-semibold">Mise en route de l&apos;espace {reste.length ? `(${d.demarrage.length - reste.length}/${d.demarrage.length})` : "— terminée"}</h2>
        <ul className="mt-2 space-y-1.5 text-sm">{d.demarrage.map((e) => <li key={e.id} className="flex items-center gap-2"><span className={e.fait ? "text-emerald-600" : "text-muted-foreground"}>{e.fait ? "✔" : "○"}</span>{e.fait ? <span className="text-muted-foreground line-through">{e.titre}</span> : <Link className="underline" href={e.lien}>{e.titre}</Link>}</li>)}</ul>
      </section>
      <section className="apix-card p-5">
        <h2 className="mb-2 font-semibold">Activité récente</h2>
        <ul className="space-y-1 text-sm">{d.activite.map((a) => <li key={a.id}><span className="text-xs text-muted-foreground">{dth(a.createdAt)}</span> — {a.auteur} — {a.details ?? `${a.action} ${a.entity}`}</li>)}{!d.activite.length && <li className="text-muted-foreground">Aucune activité enregistrée.</li>}</ul>
      </section>
    </div>
  );
}

type Compte = { firstName: string; lastName: string; email: string; phone: string | null; role: string; totpActif: boolean; lastLoginAt: string | null; createdAt: string; motDePasseChangeLe: string | null; preferencesEmails: Record<string, boolean>; types: Record<string, string>; informations: boolean; estAdmin: boolean };

function MonCompte({ setMsg }: { setMsg: (m: string) => void }) {
  const [c, setC] = useState<Compte | null>(null);
  const [mdp, setMdp] = useState({ actuel: "", nouveau: "", confirmation: "" });
  const [voirMdp, setVoirMdp] = useState(false);
  const charger = useCallback(async () => { const r = await appeler<Compte>("/api/compte/profil"); if (r.ok) setC(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  if (!c) return <LoadingState />;
  const enregistrer = async (corps: object) => { const r = await appeler("/api/compte/profil", { method: "PATCH", corps }); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="apix-card space-y-3 p-5">
        <h2 className="font-semibold">Mes informations</h2>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label>Prénom<input className="mt-1 w-full rounded border p-2" value={c.firstName} onChange={(e) => setC({ ...c, firstName: e.target.value })} /></label>
          <label>Nom<input className="mt-1 w-full rounded border p-2" value={c.lastName} onChange={(e) => setC({ ...c, lastName: e.target.value })} /></label>
          <label className="col-span-2">Téléphone<input className="mt-1 w-full rounded border p-2" value={c.phone ?? ""} onChange={(e) => setC({ ...c, phone: e.target.value })} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Adresse de connexion : <b>{c.email}</b> (pour la changer, demandez à l&apos;administrateur du cabinet). Rôle : {ROLE[c.role] ?? c.role}. Compte créé le {dt(c.createdAt)}, dernière connexion {dth(c.lastLoginAt)}.</p>
        <button className="apix-btn apix-btn-primary" onClick={() => void enregistrer({ firstName: c.firstName, lastName: c.lastName, phone: c.phone || null })}>Enregistrer</button>
      </section>
      <section className="apix-card space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Lock size={16} /> Mot de passe</h2>
        <p className="text-xs text-muted-foreground">{c.motDePasseChangeLe ? `Changé le ${dt(c.motDePasseChangeLe)}. ` : ""}12 caractères au moins, trois types de caractères, aucun mot courant. Après le changement, toutes vos sessions sont fermées.</p>
        <input type={voirMdp ? "text" : "password"} autoComplete="current-password" className="w-full rounded border p-2 text-sm" placeholder="Mot de passe actuel" value={mdp.actuel} onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })} />
        <input type={voirMdp ? "text" : "password"} autoComplete="new-password" className="w-full rounded border p-2 text-sm" placeholder="Nouveau mot de passe" value={mdp.nouveau} onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })} />
        <input type={voirMdp ? "text" : "password"} autoComplete="new-password" className="w-full rounded border p-2 text-sm" placeholder="Confirmer le nouveau mot de passe" value={mdp.confirmation} onChange={(e) => setMdp({ ...mdp, confirmation: e.target.value })} />
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={voirMdp} onChange={(e) => setVoirMdp(e.target.checked)} /> Afficher les mots de passe</label>
        {mdp.confirmation && mdp.nouveau !== mdp.confirmation && <p className="text-xs text-red-700">Les deux saisies diffèrent.</p>}
        <button disabled={!mdp.actuel || !mdp.nouveau || mdp.nouveau !== mdp.confirmation} className="apix-btn apix-btn-primary disabled:opacity-50" onClick={async () => { const r = await appeler("/api/compte/mot-de-passe", { corps: { actuel: mdp.actuel, nouveau: mdp.nouveau } }); setMsg(r.d.message ?? r.d.error ?? ""); if (r.ok) { setMdp({ actuel: "", nouveau: "", confirmation: "" }); setTimeout(() => void signOut({ callbackUrl: "/login" }), 2500); } }}>Changer le mot de passe</button>
        <p className="text-sm">Double authentification : <b className={c.totpActif ? "text-emerald-700" : "text-amber-700"}>{c.totpActif ? "active" : "non activée"}</b> — <Link className="underline" href="/settings/double-authentification">{c.totpActif ? "gérer" : "l'activer"}</Link></p>
      </section>
      <section className="apix-card space-y-2 p-5 lg:col-span-2">
        <h2 className="font-semibold">E-mails que je reçois</h2>
        {Object.entries(c.types).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.preferencesEmails[k] !== false} onChange={(e) => void enregistrer({ preferencesEmails: { [k]: e.target.checked } })} /> {l}</label>)}
        {c.estAdmin && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.informations} onChange={(e) => void enregistrer({ informations: e.target.checked })} /> Conseils et nouveautés de Cabinet 360 (pour tout le cabinet)</label>}
        <p className="text-xs text-muted-foreground">Les invitations, réinitialisations de mot de passe et messages indispensables au compte sont toujours envoyés. Les notifications restent visibles dans l&apos;application.</p>
      </section>
    </div>
  );
}

type Membre = { id: string; firstName: string; lastName: string; email: string; role: string; isActive: boolean; totpActif: boolean; lastLoginAt: string | null; createdAt: string; missionsEnCours: number; echecs30j: number };

function Equipe({ setMsg }: { setMsg: (m: string) => void }) {
  const [l, setL] = useState<Membre[] | null>(null);
  const [transfert, setTransfert] = useState({ de: "", vers: "" });
  const [lot, setLot] = useState("");
  const [rapport, setRapport] = useState<string[]>([]);
  const charger = useCallback(async () => { const r = await appeler<{ equipe: Membre[] }>("/api/cabinet/equipe"); if (r.ok) setL(r.d.equipe); }, []);
  useEffect(() => { void charger(); }, [charger]);
  if (!l) return <LoadingState />;
  const actifs = l.filter((m) => m.isActive);
  const inviterLot = async () => {
    const { lireInvitations } = await import("@/lib/cabinet/espace");
    const { lignes, erreurs } = lireInvitations(lot);
    const r: string[] = [...erreurs];
    for (const x of lignes) { const res = await appeler("/api/admin/users/inviter", { corps: x }); r.push(`${x.email} : ${res.ok ? "invitation envoyée" : res.d.error ?? "refusée"}`); }
    setRapport(r); void charger();
  };
  return (
    <div className="space-y-5">
      <section className="apix-card p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Équipe du cabinet ({actifs.length} actif(s))</h2><Link className="apix-btn" href="/settings/admin">Inviter, changer un rôle, désactiver →</Link></div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Membre</th><th>Rôle</th><th>2FA</th><th>Dernière connexion</th><th>Missions en cours</th><th>Échecs (30 j)</th><th /></tr></thead>
          <tbody>{l.map((m) => <tr key={m.id} className={`border-b ${m.isActive ? "" : "text-muted-foreground"}`}><td className="p-2">{m.firstName} {m.lastName}<div className="text-xs text-muted-foreground">{m.email}</div></td><td>{ROLE[m.role] ?? m.role}{m.isActive ? "" : " (désactivé)"}</td><td className={m.totpActif ? "text-emerald-700" : "text-amber-700"}>{m.totpActif ? "oui" : "non"}</td><td>{m.lastLoginAt ? dth(m.lastLoginAt) : "jamais"}</td><td>{m.missionsEnCours}</td><td className={m.echecs30j >= 5 ? "font-semibold text-red-700" : ""}>{m.echecs30j}</td><td>{m.isActive && <button className="text-xs underline" onClick={async () => { if (!(await confirmer(`Fermer toutes les sessions de ${m.firstName} ${m.lastName} ?`))) return; const r = await appeler("/api/cabinet/equipe", { corps: { action: "deconnecter", userId: m.id } }); setMsg(r.d.message ?? r.d.error ?? ""); }}>déconnecter</button>}</td></tr>)}</tbody></table></div>
      </section>
      <section className="apix-card space-y-2 p-5">
        <h2 className="font-semibold">Départ d&apos;un collaborateur : transférer ses missions</h2>
        <p className="text-xs text-muted-foreground">Les missions non terminées (brouillon, en cours, en revue) passent à la personne choisie. Pensez ensuite à désactiver le compte qui part.</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select className="rounded border p-1.5" value={transfert.de} onChange={(e) => setTransfert({ ...transfert, de: e.target.value })}><option value="">De…</option>{l.filter((m) => m.missionsEnCours > 0).map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName} ({m.missionsEnCours})</option>)}</select>
          <span>→</span>
          <select className="rounded border p-1.5" value={transfert.vers} onChange={(e) => setTransfert({ ...transfert, vers: e.target.value })}><option value="">Vers…</option>{actifs.filter((m) => m.id !== transfert.de).map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}</select>
          <button disabled={!transfert.de || !transfert.vers} className="apix-btn apix-btn-primary disabled:opacity-50" onClick={async () => { const r = await appeler("/api/cabinet/equipe", { corps: { action: "transferer", ...transfert } }); setMsg(r.d.message ?? r.d.error ?? ""); setTransfert({ de: "", vers: "" }); void charger(); }}>Transférer</button>
        </div>
      </section>
      <section className="apix-card space-y-2 p-5">
        <h2 className="font-semibold">Inviter plusieurs personnes</h2>
        <p className="text-xs text-muted-foreground">Une personne par ligne : Prénom ; Nom ; e-mail ; rôle (admin, expert, collaborateur ou assistant — collaborateur par défaut). Chacun reçoit son lien et choisit lui-même son mot de passe. Les limites de votre offre s&apos;appliquent.</p>
        <textarea className="h-28 w-full rounded border p-2 font-mono text-xs" placeholder={"Awa ; Diop ; awa.diop@cabinet.sn ; collaborateur\nMoussa ; Fall ; m.fall@cabinet.sn ; expert"} value={lot} onChange={(e) => setLot(e.target.value)} />
        <button disabled={!lot.trim()} className="apix-btn apix-btn-primary disabled:opacity-50" onClick={() => void inviterLot()}>Envoyer les invitations</button>
        {rapport.length > 0 && <ul className="text-xs">{rapport.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </section>
    </div>
  );
}

function Personnalisation({ setMsg }: { setMsg: (m: string) => void }) {
  const [d, setD] = useState<{ menu: { masquees: string[]; parRole: Record<string, string[]> }; sections: string[]; roles: string[] } | null>(null);
  const charger = useCallback(async () => { const r = await appeler<NonNullable<typeof d>>("/api/cabinet/espace"); if (r.ok) setD(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <LoadingState />;
  const sauver = async (corps: object) => { const r = await appeler("/api/cabinet/espace", { method: "PATCH", corps }); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); };
  const basculer = (liste: string[], s: string) => (liste.includes(s) ? liste.filter((x) => x !== s) : [...liste, s]);
  return (
    <div className="space-y-5">
      <section className="apix-card space-y-2 p-5">
        <h2 className="font-semibold">Modules affichés dans le menu</h2>
        <p className="text-xs text-muted-foreground">Masquez les modules que votre cabinet n&apos;utilise pas (par exemple le commissariat aux comptes ou les grandes entreprises) : ils disparaissent du menu de tous les membres. Ils restent accessibles par la recherche et les liens, et aucune donnée n&apos;est touchée. La section Plateforme et sécurité reste toujours visible.</p>
        <div className="grid gap-1.5 sm:grid-cols-2">{d.sections.map((s) => <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!d.menu.masquees.includes(s)} onChange={() => void sauver({ sectionsMasquees: basculer(d.menu.masquees, s) })} /> {s.charAt(0) + s.slice(1).toLowerCase()}</label>)}</div>
      </section>
      <section className="apix-card space-y-2 p-5">
        <h2 className="font-semibold">« Menu de mon rôle »</h2>
        <p className="text-xs text-muted-foreground">Quand un membre coche « Menu de mon rôle » dans le menu, seules les sections choisies ici pour son rôle s&apos;affichent. L&apos;administrateur voit toujours tout.</p>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="p-1">Section</th>{d.roles.map((r) => <th key={r} className="p-1">{ROLE[r]}</th>)}</tr></thead>
          <tbody>{d.sections.map((s) => <tr key={s} className="border-t"><td className="p-1">{s.charAt(0) + s.slice(1).toLowerCase()}</td>{d.roles.map((r) => <td key={r} className="p-1"><input type="checkbox" checked={(d.menu.parRole[r] ?? []).includes(s)} onChange={() => void sauver({ sectionsParRole: { ...d.menu.parRole, [r]: basculer(d.menu.parRole[r] ?? [], s) } })} /></td>)}</tr>)}</tbody></table></div>
        <button className="text-sm underline" onClick={async () => { if ((await confirmer("Revenir au menu par défaut de l'application ?"))) void sauver({ reinitialiserMenu: true }); }}>Revenir au menu par défaut</button>
      </section>
    </div>
  );
}

type Ligne = { id: string; action: string; entity: string; entityId: string | null; details: string | null; auteur: string; ipAddress: string | null; createdAt: string };

function Journal() {
  const [f, setF] = useState({ utilisateur: "", q: "", du: "", au: "" });
  const [page, setPage] = useState(0);
  const [d, setD] = useState<{ lignes: Ligne[]; total: number; utilisateurs: { id: string; nom: string }[] } | null>(null);
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  const charger = useCallback(async () => { const r = await appeler<NonNullable<typeof d>>(`/api/cabinet/journal?${params}&page=${page}`); if (r.ok) setD(r.d); }, [params, page]);
  useEffect(() => { void charger(); }, [charger]);
  return (
    <section className="apix-card space-y-3 p-5">
      <h2 className="font-semibold">Journal d&apos;activité du cabinet</h2>
      <p className="text-xs text-muted-foreground">Les actions enregistrées par l&apos;application (créations, modifications, validations, réglages). Le journal ne peut être ni modifié ni effacé. Les connexions ont leur propre journal (Sécurité).</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <select className="rounded border p-1.5" value={f.utilisateur} onChange={(e) => { setPage(0); setF({ ...f, utilisateur: e.target.value }); }}><option value="">Tous les membres</option>{d?.utilisateurs.map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}</select>
        <input className="w-56 rounded border p-1.5" placeholder="Rechercher (action, objet, détail)" value={f.q} onChange={(e) => { setPage(0); setF({ ...f, q: e.target.value }); }} />
        <label className="text-xs">Du <input type="date" className="rounded border p-1" value={f.du} onChange={(e) => { setPage(0); setF({ ...f, du: e.target.value }); }} /></label>
        <label className="text-xs">au <input type="date" className="rounded border p-1" value={f.au} onChange={(e) => { setPage(0); setF({ ...f, au: e.target.value }); }} /></label>
        <a className="apix-btn" href={`/api/cabinet/journal?${params}&format=csv`}>Exporter en CSV</a>
      </div>
      {!d ? <LoadingState /> : <>
        <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-1.5">Date</th><th>Membre</th><th>Action</th><th>Objet</th><th>Détail</th></tr></thead>
          <tbody>{d.lignes.map((l) => <tr key={l.id} className="border-b align-top"><td className="p-1.5 whitespace-nowrap">{dth(l.createdAt)}</td><td>{l.auteur}</td><td>{l.action}</td><td>{l.entity}</td><td>{l.details}</td></tr>)}{!d.lignes.length && <tr><td className="p-2 text-muted-foreground" colSpan={5}>Aucune entrée.</td></tr>}</tbody></table></div>
        <div className="flex items-center gap-3 text-sm"><span>{d.total.toLocaleString("fr-FR")} entrée(s)</span><button disabled={page === 0} className="underline disabled:opacity-40" onClick={() => setPage(page - 1)}>précédentes</button><button disabled={(page + 1) * 100 >= d.total} className="underline disabled:opacity-40" onClick={() => setPage(page + 1)}>suivantes</button></div>
      </>}
    </section>
  );
}

function TousLesReglages({ estAdmin }: { estAdmin: boolean }) {
  const groupes: { titre: string; icone: typeof User; liens: { href: string; titre: string; desc: string; admin?: boolean; telechargement?: boolean }[] }[] = [
    { titre: "Cabinet", icone: Building, liens: [
      { href: "/settings/cabinet", titre: "Fiche du cabinet", desc: "Raison sociale, NINEA, RCCM, adresse, n° d'Ordre : imprimés sur vos factures.", admin: true },
      { href: "/settings/admin", titre: "Utilisateurs et rôles", desc: "Inviter, changer un rôle, désactiver, réinitialiser la double authentification.", admin: true },
    ] },
    { titre: "Sécurité", icone: ShieldCheck, liens: [
      { href: "/settings/double-authentification", titre: "Ma double authentification", desc: "Application sur téléphone et codes de secours." },
      { href: "/settings/securite-cabinet", titre: "Sécurité du cabinet", desc: "2FA pour tous, adresses IP autorisées, accès du support, déconnexion générale.", admin: true },
      { href: "/settings/journal-connexions", titre: "Journal des connexions", desc: "Connexions, échecs et verrouillages des 30 derniers jours.", admin: true },
    ] },
    { titre: "Abonnement", icone: CreditCard, liens: [
      { href: "/abonnement", titre: "Offre, paiements et reçus", desc: "Changer d'offre, payer, codes promo, reçus, parrainage, clôture du cabinet.", admin: true },
    ] },
    { titre: "Intelligence artificielle", icone: Cpu, liens: [
      { href: "/settings/ai", titre: "Réglages de l'IA", desc: "Niveau, IA de secours, désactivation, règles du cabinet, crédits et recharges.", admin: true },
    ] },
    { titre: "Données", icone: Database, liens: [
      { href: "/comptabilite/migration", titre: "Reprise de données", desc: "Importer balance, grand livre, fichiers d'un autre logiciel." },
      { href: "/api/cabinet/export-complet", titre: "Exporter toutes les données du cabinet", desc: "Archive complète à conserver ou à reprendre ailleurs.", admin: true, telechargement: true },
    ] },
    { titre: "Intégrations", icone: KeyRound, liens: [
      { href: "/settings/connecteurs", titre: "Facture électronique et paiements", desc: "Certification FNE (Côte d'Ivoire), paiement instantané PI-SPI.", admin: true },
      { href: "/settings/api-keys", titre: "Clés d'API et webhooks", desc: "Connecter vos outils à Cabinet 360.", admin: true },
      { href: "/developpeurs#mcp", titre: "Assistants IA (MCP)", desc: "Interroger vos dossiers depuis votre assistant IA habituel." },
      { href: "/developpeurs", titre: "Documentation de l'API", desc: "Pour vos prestataires informatiques." },
    ] },
    { titre: "Aide", icone: LifeBuoy, liens: [
      { href: "/aide/support", titre: "Assistance", desc: "Écrire à l'équipe Cabinet 360 et suivre vos demandes." },
      { href: "/aide", titre: "Comment faire… ?", desc: "L'assistant indique l'écran et le parcours." },
      { href: "/statut", titre: "État du service", desc: "Incidents et maintenances en cours." },
    ] },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groupes.map((g) => { const liens = g.liens.filter((l) => !l.admin || estAdmin); if (!liens.length) return null; return (
        <section key={g.titre} className="apix-card space-y-2 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><g.icone size={16} /> {g.titre}</h2>
          {liens.map((l) => l.telechargement
            ? <a key={l.href} href={l.href} download className="block rounded-lg border border-border p-3 hover:bg-muted/40"><span className="block text-sm font-semibold">{l.titre}</span><span className="block text-xs text-muted-foreground">{l.desc}</span></a>
            : <Link key={l.href} href={l.href} className="block rounded-lg border border-border p-3 hover:bg-muted/40"><span className="block text-sm font-semibold">{l.titre}</span><span className="block text-xs text-muted-foreground">{l.desc}</span></Link>)}
        </section>
      ); })}
    </div>
  );
}
