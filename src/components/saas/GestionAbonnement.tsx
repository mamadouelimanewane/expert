"use client";

import { ParrainageCabinet } from "./ParrainageCabinet";
import { useCallback, useEffect, useState } from "react";
import { MOIS_OFFERTS_ANNUEL, PRIX_GOLD, PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";

type Etat = {
  offre: "GRATUIT" | "PRO" | "GOLD"; statut: string; essaiFin: string | null; abonnementFin: string | null; periodicite: string | null; echeance: string;
  limites: { offre: string; essai: boolean; utilisateurs: number; dossiers: number }; utilisation: { utilisateurs: number; dossiers: number };
  ordre: { verifie: boolean; demandeLe: string | null; numero: string | null }; paiement: { ouvert: boolean; raison?: string }; services: { id: number; nom: string }[];
  paiements: { id: string; offre: string; periodicite: string; utilisateurs: number; montant: number; statut: string; message: string | null; lien: string | null; createdAt: string; numeroRecu?: string | null }[];
  limitesActives: boolean; estAdmin: boolean;
  depassement?: { utilisateurs: number; dossiers: number } | null;
  cloture?: { demandeeLe: string; motif: string | null } | null;
};
const LIB: Record<string, string> = { GRATUIT: "Gratuit", PRO: "Pro", GOLD: "Gold" };
const ST: Record<string, string> = { EN_ATTENTE: "en attente de paiement", PAYE: "payé", ECHEC: "échoué", ANNULE: "annulé" };
const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;
const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");

/** Abonnement du cabinet connecté : offre en cours, utilisation, paiement Pro ou Gold par Versus, historique. Rien pour un visiteur. */
export function GestionAbonnement({ offreInitiale, retourPaiement, echec }: { offreInitiale?: string; retourPaiement?: string; echec?: boolean }) {
  const [e, setE] = useState<Etat | null>(null);
  const [choix, setChoix] = useState({ offre: (offreInitiale === "gold" ? "GOLD" : "PRO") as "PRO" | "GOLD", periodicite: "MENSUEL" as "MENSUEL" | "ANNUEL", utilisateurs: 1, serviceId: 0, numero: "" });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [promo, setPromo] = useState<{ saisie: string; applique: { code: string; pourcentage: number; montant: number; remise: number; pour: string } | null; erreur: string }>({ saisie: "", applique: null, erreur: "" });
  const [envoi, setEnvoi] = useState(false);
  const [clot, setClot] = useState({ ouvert: false, motif: "", confirmation: "" });
  const charger = useCallback(async () => {
    const r = await fetch("/api/saas/subscribe");
    if (!r.ok) { setE(null); return; }
    const d = (await r.json()) as Etat;
    setE(d);
    setChoix((c) => ({ ...c, offre: offreInitiale === "pro" ? "PRO" : offreInitiale === "gold" ? "GOLD" : d.offre === "GOLD" ? "GOLD" : c.offre, utilisateurs: Math.max(c.utilisateurs, d.utilisation.utilisateurs, 1) }));
  }, [offreInitiale]);
  useEffect(() => { void charger(); }, [charger]);
  useEffect(() => {
    if (!retourPaiement || !/^[a-f0-9]{24}$/i.test(retourPaiement)) return;
    fetch(`/api/saas/subscribe?verifier=${retourPaiement}`).then((r) => r.json()).then((d) => { setMsg({ ok: d.statut === "PAYE", t: d.statut === "PAYE" ? "Paiement confirmé : votre abonnement est actif." : echec ? `Le paiement n'a pas abouti${d.message ? ` (${d.message})` : ""}.` : `Paiement en attente de confirmation${d.message ? ` : ${d.message}` : ""}. Revenez dans quelques minutes.` }); void charger(); }).catch(() => {});
  }, [retourPaiement, echec, charger]);
  if (!e) return null;
  const mensuel = choix.offre === "GOLD" ? PRIX_GOLD : PRIX_PRO;
  const total = (choix.periodicite === "ANNUEL" ? prixAnnuel(mensuel) : mensuel) * choix.utilisateurs;
  const promoValable = promo.applique && promo.applique.pour === `${choix.offre}-${choix.periodicite}-${choix.utilisateurs}` ? promo.applique : null;
  const payer = async () => {
    setEnvoi(true); setMsg(null);
    const r = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "payer", offre: choix.offre, periodicite: choix.periodicite, utilisateurs: choix.utilisateurs, ...(promoValable ? { codePromo: promoValable.code } : {}), ...(choix.serviceId ? { serviceId: choix.serviceId, numeroCompte: choix.numero || undefined } : {}) }) });
    const d = await r.json().catch(() => ({}));
    setEnvoi(false);
    if (!r.ok) { setMsg({ ok: false, t: d.error ?? "Paiement impossible." }); return; }
    if (d.lien) { window.location.href = d.lien; return; }
    setMsg({ ok: true, t: d.instructions ? `Suivez les instructions : ${d.instructions}` : "Demande envoyée : validez le paiement sur votre téléphone." });
    void charger();
  };
  const barre = (n: number, max: number) => <span className={n > max ? "text-red-700 font-semibold" : ""}>{n} / {max >= 100000 ? "illimité" : max}</span>;

  return (
    <section className="mx-auto max-w-5xl px-5 pt-8 sm:px-8 space-y-4">
      <div className="rounded-2xl border border-[#006b42]/30 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-extrabold">Votre abonnement : {LIB[e.offre]}{e.limites.essai ? " (essai en cours, droits Pro)" : ""}</h2>
          <span className="text-sm text-[#506359]">{e.abonnementFin ? `Payé jusqu'au ${dt(e.abonnementFin)}${e.periodicite === "ANNUEL" ? " (annuel)" : " (mensuel)"}` : e.limites.essai ? `Essai jusqu'au ${dt(e.essaiFin)}` : ""}</span>
        </div>
        {e.echeance === "GRACE" && <p className="text-sm text-amber-800 bg-amber-50 rounded p-2">Votre abonnement est arrivé à échéance : renouvelez-le dans les 7 jours pour garder vos droits. Passé ce délai, le cabinet revient à l&apos;offre Gratuit (aucune donnée supprimée).</p>}
        <div className="text-sm grid sm:grid-cols-2 gap-1">
          <span>Utilisateurs : {barre(e.utilisation.utilisateurs, e.limites.utilisateurs)}</span>
          <span>Dossiers actifs : {barre(e.utilisation.dossiers, e.limites.dossiers)}</span>
        </div>
        {e.depassement && <p className="text-sm text-amber-800 bg-amber-50 rounded p-2">Le cabinet dépasse les limites de son offre{e.depassement.utilisateurs ? ` de ${e.depassement.utilisateurs} utilisateur(s)` : ""}{e.depassement.utilisateurs && e.depassement.dossiers ? " et" : ""}{e.depassement.dossiers ? ` de ${e.depassement.dossiers} dossier(s)` : ""}. Les comptes et dossiers existants restent ouverts et rien n&apos;est perdu, mais aucun nouvel utilisateur ni dossier ne peut être ajouté tant que le cabinet est au-delà de ses limites : passez à une offre supérieure, ou désactivez des comptes ou archivez des dossiers.</p>}
        {!e.limitesActives && <p className="text-xs text-[#506359]">Phase de test : les limites ne bloquent pas encore la création d&apos;utilisateurs ou de dossiers.</p>}
        {e.offre === "GRATUIT" && <div className="text-sm">{e.ordre.verifie ? <span className="text-[#006b42]">Cabinet inscrit à l&apos;Ordre vérifié : dossiers sans limite.</span> : e.ordre.demandeLe ? <span>Vérification de l&apos;inscription à l&apos;Ordre demandée le {dt(e.ordre.demandeLe)} : en cours.</span> : e.estAdmin && <button className="underline text-[#006b42]" onClick={async () => { const r = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ordre" }) }); const d = await r.json().catch(() => ({})); setMsg({ ok: r.ok, t: r.ok ? "Demande envoyée : l'équipe vérifie votre inscription à l'Ordre." : d.error }); void charger(); }}>Cabinet inscrit à l&apos;Ordre ? Demander l&apos;accès sans limite de dossiers</button>}</div>}
      </div>

      {msg && <p className={`text-sm rounded p-3 ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.t}</p>}

      {e.estAdmin && <div className="rounded-2xl border border-[#dce4de] bg-white p-5 shadow-sm space-y-3">
        <h3 className="text-lg font-bold">{e.offre === "GRATUIT" ? "Passer à Pro ou Gold" : "Renouveler ou changer d'offre"}</h3>
        <div className="flex flex-wrap gap-3 items-end text-sm">
          <label>Offre<br /><select className="border rounded px-2 py-1" value={choix.offre} onChange={(x) => setChoix({ ...choix, offre: x.target.value as "PRO" | "GOLD" })}><option value="PRO">Pro — {xof(PRIX_PRO)} / utilisateur / mois</option><option value="GOLD">Gold — {xof(PRIX_GOLD)} / utilisateur / mois</option></select></label>
          <label>Paiement<br /><select className="border rounded px-2 py-1" value={choix.periodicite} onChange={(x) => setChoix({ ...choix, periodicite: x.target.value as "MENSUEL" | "ANNUEL" })}><option value="MENSUEL">Mensuel</option><option value="ANNUEL">Annuel ({MOIS_OFFERTS_ANNUEL} mois offerts)</option></select></label>
          <label>Utilisateurs<br /><input type="number" min={Math.max(1, e.utilisation.utilisateurs)} className="border rounded px-2 py-1 w-20" value={choix.utilisateurs} onChange={(x) => setChoix({ ...choix, utilisateurs: Math.max(1, Number(x.target.value)) })} /></label>
          {e.services.length > 0 && <label>Moyen de paiement<br /><select className="border rounded px-2 py-1" value={choix.serviceId} onChange={(x) => setChoix({ ...choix, serviceId: Number(x.target.value) })}><option value={0}>Choisir sur la page Versus</option>{e.services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</select></label>}
          {choix.serviceId > 0 && <label>Numéro à débiter<br /><input className="border rounded px-2 py-1 w-40" placeholder="77 000 00 00" value={choix.numero} onChange={(x) => setChoix({ ...choix, numero: x.target.value.replace(/[^\d+]/g, "") })} /></label>}
        </div>
        <div className="flex flex-wrap items-end gap-2 text-sm"><label>Code promo<br /><input className="border rounded px-2 py-1 w-40 uppercase" value={promo.saisie} onChange={(x) => setPromo({ saisie: x.target.value, applique: null, erreur: "" })} /></label><button className="underline text-[#006b42]" disabled={!promo.saisie.trim()} onClick={async () => { const r = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verifierCode", code: promo.saisie, offre: choix.offre, periodicite: choix.periodicite, utilisateurs: choix.utilisateurs }) }); const d = await r.json().catch(() => ({})); setPromo({ saisie: promo.saisie, applique: r.ok ? { ...d, pour: `${choix.offre}-${choix.periodicite}-${choix.utilisateurs}` } : null, erreur: r.ok ? "" : d.error ?? "Code refusé." }); }}>Appliquer</button>{promoValable ? <span className="text-[#006b42]">−{promoValable.pourcentage} % ({xof(promoValable.remise)}) : vous payez {xof(promoValable.montant)}</span> : promo.applique && <span className="text-amber-700">Choix modifié : appliquez de nouveau le code.</span>}{promo.erreur && <span className="text-red-700">{promo.erreur}</span>}</div>
        <p className="text-sm">Total : <strong>{xof(total)}</strong> HT pour {choix.periodicite === "ANNUEL" ? "12 mois" : "1 mois"}, {choix.utilisateurs} utilisateur(s).{choix.utilisateurs < e.utilisation.utilisateurs && <span className="text-red-700"> Le cabinet compte {e.utilisation.utilisateurs} utilisateurs.</span>}</p>
        {e.paiement.ouvert ? <button disabled={envoi || choix.utilisateurs < e.utilisation.utilisateurs} className="rounded-xl bg-[#006b42] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" onClick={payer}>{envoi ? "Préparation du paiement…" : "Payer avec Versus"}</button> : <p className="text-sm text-amber-800 bg-amber-50 rounded p-2">{e.paiement.raison}</p>}
        <p className="text-xs text-[#506359]">Vous êtes redirigé vers la page de paiement sécurisée de Versus (mobile money, carte). L&apos;abonnement s&apos;active quand Versus confirme le paiement ; un renouvellement de la même offre s&apos;ajoute à la période en cours.</p>
      </div>}

      {e.estAdmin && <ParrainageCabinet />}

      {e.estAdmin && <div className="rounded-2xl border border-[#dce4de] bg-white p-5 shadow-sm space-y-2 text-sm">
        <h3 className="text-lg font-bold">Clôturer le cabinet</h3>
        {e.cloture ? (<>
          <p className="text-amber-800">Clôture demandée le {dt(e.cloture.demandeeLe)}{e.cloture.motif ? ` (${e.cloture.motif})` : ""}. L&apos;équipe la traite : l&apos;accès sera coupé à la clôture, les données conservées {30} jours, puis supprimées définitivement.</p>
          <button className="underline text-[#006b42]" onClick={async () => { const r = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "annulerCloture" }) }); setMsg({ ok: r.ok, t: r.ok ? "Demande de clôture retirée." : "Action impossible." }); void charger(); }}>Retirer la demande de clôture</button>
        </>) : !clot.ouvert ? <button className="underline text-red-700" onClick={() => setClot({ ...clot, ouvert: true })}>Demander la clôture du cabinet…</button> : (<>
          <p>Avant de clôturer, téléchargez l&apos;<a className="underline text-[#006b42]" href="/api/cabinet/export-complet" download>export complet des données du cabinet</a>. À la clôture, plus personne ne peut se connecter ; les données sont conservées 30 jours (vous pouvez encore revenir), puis supprimées définitivement. Les reçus d&apos;abonnement sont conservés par la plateforme.</p>
          <label className="block">Motif<input className="block w-full border rounded px-2 py-1" value={clot.motif} onChange={(x) => setClot({ ...clot, motif: x.target.value })} /></label>
          <label className="block">Pour confirmer, saisissez le nom du cabinet<input className="block w-full border rounded px-2 py-1" value={clot.confirmation} onChange={(x) => setClot({ ...clot, confirmation: x.target.value })} /></label>
          <div className="flex gap-2"><button className="rounded-xl bg-red-700 px-4 py-2 font-bold text-white disabled:opacity-50" disabled={clot.motif.trim().length < 3 || !clot.confirmation.trim()} onClick={async () => { const r = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cloture", motif: clot.motif, confirmation: clot.confirmation }) }); const x = await r.json().catch(() => ({})); setMsg({ ok: r.ok, t: r.ok ? "Demande de clôture envoyée à l'équipe." : x.error ?? "Action impossible." }); if (r.ok) setClot({ ouvert: false, motif: "", confirmation: "" }); void charger(); }}>Demander la clôture</button><button className="underline" onClick={() => setClot({ ouvert: false, motif: "", confirmation: "" })}>Annuler</button></div>
        </>)}
      </div>}

      {e.paiements.length > 0 && <div className="rounded-2xl border border-[#dce4de] bg-white p-5 shadow-sm"><h3 className="text-lg font-bold mb-2">Historique des paiements</h3>
        <table className="w-full text-sm"><thead><tr className="text-left text-[#506359]"><th>Date</th><th>Offre</th><th>Utilisateurs</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
          <tbody>{e.paiements.map((p) => <tr key={p.id} className="border-t border-[#eef2ef]"><td>{dt(p.createdAt)}</td><td>{LIB[p.offre]} {p.periodicite === "ANNUEL" ? "annuel" : "mensuel"}</td><td>{p.utilisateurs}</td><td className="text-right">{xof(p.montant)}</td><td title={p.message ?? ""}>{ST[p.statut] ?? p.statut}</td><td>{p.numeroRecu && <a className="underline" href={`/abonnement/recu/${p.id}`}>reçu {p.numeroRecu}</a>}{p.statut === "EN_ATTENTE" && <span className="space-x-2">{p.lien && <a className="underline" href={p.lien}>payer</a>}<button className="underline" onClick={async () => { const d = await fetch(`/api/saas/subscribe?verifier=${p.id}`).then((r) => r.json()); setMsg({ ok: d.statut === "PAYE", t: d.statut === "PAYE" ? "Paiement confirmé : abonnement actif." : `Statut : ${ST[d.statut] ?? d.statut}${d.message ? ` — ${d.message}` : ""}` }); void charger(); }}>vérifier</button></span>}</td></tr>)}</tbody></table>
      </div>}
    </section>
  );
}
