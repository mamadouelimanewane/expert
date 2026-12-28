"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Mail, MailCheck, UserPlus } from "lucide-react";
import { toast } from "@/lib/toast";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Demande = { id: string; name: string; email: string; cabinet: string; message: string; offer: string | null; createdAt: string; expiresAt: string; statut: string | null; notes: string | null; emailConfirmeLe: string | null; convertieLe: string | null; relanceeLe: string | null };
const STATUTS: Record<string, string> = { NOUVELLE: "Nouvelle", CONTACTEE: "Contactée", CONVERTIE: "Convertie", ABANDONNEE: "Abandonnée" };
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

// Suivi des demandes d'essai et conversion en cabinet (opérateurs de la plateforme).
export default function ProspectsPage() {
  const [d, setD] = useState<{ demandes: Demande[]; compteurs: Record<string, number> } | null>(null);
  const [erreur, setErreur] = useState("");
  const [filtre, setFiltre] = useState("");
  const [lien, setLien] = useState("");
  const [nv, setNv] = useState({ cabinet: "", prenom: "", nom: "", email: "", pays: "SN", avecDemo: true });
  const [creation, setCreation] = useState(false);
  const creerDirect = async (e: React.FormEvent) => {
    e.preventDefault(); if (creation) return;
    if (!(await confirmer(`Créer le cabinet d'essai « ${nv.cabinet} » et inviter ${nv.email} comme administrateur ?`))) return;
    setCreation(true);
    const r = await fetch("/api/admin/prospects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nv) });
    const j = await r.json(); setCreation(false);
    if (!r.ok) return toast.error(j.error);
    toast.success(j.envoye ? "Cabinet créé, invitation envoyée" : "Cabinet créé : transmettez le lien d'invitation");
    if (j.lien) setLien(j.lien);
    setNv({ cabinet: "", prenom: "", nom: "", email: "", pays: "SN", avecDemo: true });
  };
  const charger = useCallback(() => fetch("/api/admin/prospects").then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setErreur(j.error); }).catch(() => setErreur("Erreur de chargement")), []);
  useEffect(() => { charger(); }, [charger]);
  const patch = async (id: string, data: object) => { const r = await fetch(`/api/admin/prospects/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); if (!r.ok) toast.error((await r.json()).error); charger(); };
  const convertir = async (x: Demande) => {
    if (!(await confirmer(`Créer le cabinet « ${x.cabinet} » (essai de 30 jours, avec dossiers de démonstration) et inviter ${x.email} comme administrateur ?`))) return;
    const r = await fetch(`/api/admin/prospects/${x.id}`, { method: "POST" }); const j = await r.json();
    if (!r.ok) return toast.error(j.error);
    toast.success(j.envoye ? "Cabinet créé, invitation envoyée" : "Cabinet créé : transmettez le lien d'invitation");
    if (j.lien) setLien(j.lien);
    charger();
  };
  if (erreur) return <div className="p-6"><p className="apix-card p-6 text-sm text-[#B91C1C]">{erreur}</p></div>;
  if (!d) return <LoadingState />;
  const liste = d.demandes.filter((x) => !filtre || (x.statut ?? "NOUVELLE") === filtre);
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div><h1 className="page-title">Prospects et demandes d&apos;essai</h1><p className="page-subtitle">Chaque demande déposée sur la page Abonnement : suivi, relance, puis création du cabinet et invitation de son administrateur.</p></div>
      <div className="flex flex-wrap gap-2 text-sm">
        <button onClick={() => setFiltre("")} className={`rounded-full border px-3 py-1 ${!filtre ? "bg-primary text-[#FFFFFF]" : "border-border"}`}>Toutes · {d.demandes.length}</button>
        {Object.entries(STATUTS).map(([k, l]) => <button key={k} onClick={() => setFiltre(k)} className={`rounded-full border px-3 py-1 ${filtre === k ? "bg-primary text-[#FFFFFF]" : "border-border"}`}>{l} · {d.compteurs[k] ?? 0}</button>)}
      </div>
      <form onSubmit={creerDirect} className="apix-card space-y-3 p-5 text-sm">
        <div><p className="font-semibold">Créer un cabinet de démonstration pour un prospect</p><p className="text-muted-foreground">Chaque prospect reçoit son propre cabinet et une invitation par e-mail pour choisir son mot de passe. Il ne voit ni la démonstration partagée ni les données des autres. Les prospects qui remplissent la demande d&apos;essai sur la page Abonnement reçoivent le même espace automatiquement, dès qu&apos;ils confirment leur adresse.</p></div>
        <div className="grid gap-2 md:grid-cols-5">
          <input required minLength={2} placeholder="Nom du cabinet" value={nv.cabinet} onChange={(e) => setNv({ ...nv, cabinet: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 md:col-span-2" />
          <input required placeholder="Prénom" value={nv.prenom} onChange={(e) => setNv({ ...nv, prenom: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2" />
          <input placeholder="Nom" value={nv.nom} onChange={(e) => setNv({ ...nv, nom: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2" />
          <select value={nv.pays} onChange={(e) => setNv({ ...nv, pays: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2">{[["SN", "Sénégal"], ["CI", "Côte d'Ivoire"], ["ML", "Mali"], ["BF", "Burkina Faso"], ["BJ", "Bénin"], ["TG", "Togo"], ["NE", "Niger"], ["GW", "Guinée-Bissau"]].map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
          <input required type="email" placeholder="Adresse e-mail du prospect" value={nv.email} onChange={(e) => setNv({ ...nv, email: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 md:col-span-3" />
          <button disabled={creation} className="rounded-lg bg-primary px-3 py-2 font-semibold text-[#FFFFFF] md:col-span-2">{creation ? "Création… (jusqu'à deux minutes)" : "Créer le cabinet et inviter"}</button>
          <label className="flex items-center gap-2 md:col-span-5"><input type="checkbox" checked={nv.avecDemo} onChange={(e) => setNv({ ...nv, avecDemo: e.target.checked })} /> Remplir le cabinet de dossiers fictifs complets (comptabilité validée, paie, missions, factures) pour qu&apos;il puisse travailler tout de suite</label>
        </div>
      </form>
      {lien && <div className="apix-card space-y-2 p-4 text-sm"><p className="font-semibold">Lien d&apos;invitation à transmettre (valable 7 jours, messagerie non configurée)</p><input readOnly value={lien} onFocus={(e) => e.target.select()} className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs" /></div>}
      <div className="apix-card overflow-x-auto p-5">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Reçue</th><th className="p-2">Cabinet et contact</th><th className="p-2">Offre</th><th className="p-2">Message</th><th className="p-2">Statut</th><th className="p-2">Notes</th><th className="p-2" /></tr></thead>
          <tbody>{liste.map((x) => { const statut = x.statut ?? "NOUVELLE"; return (
            <tr key={x.id} className="border-b border-border align-top">
              <td className="p-2">{date(x.createdAt)}</td>
              <td className="p-2"><b>{x.cabinet}</b><br />{x.name}<br /><a href={`mailto:${x.email}`} className="text-xs underline">{x.email}</a> {x.emailConfirmeLe ? <MailCheck size={13} className="inline text-[#15803D]" aria-label="Adresse confirmée" /> : <span className="text-xs text-muted-foreground">(non confirmée)</span>}</td>
              <td className="p-2">{x.offer || "—"}</td>
              <td className="max-w-xs p-2 text-xs">{x.message || "—"}</td>
              <td className="p-2">{statut === "CONVERTIE" ? <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]"><CheckCircle2 size={14} /> Convertie le {date(x.convertieLe)}</span> : <select value={statut} onChange={(e) => patch(x.id, { statut: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-1">{["NOUVELLE", "CONTACTEE", "ABANDONNEE"].map((k) => <option key={k} value={k}>{STATUTS[k]}</option>)}</select>}{x.relanceeLe && <p className="mt-1 text-xs text-muted-foreground">Relancée le {date(x.relanceeLe)}</p>}</td>
              <td className="p-2"><textarea defaultValue={x.notes ?? ""} onBlur={(e) => e.target.value !== (x.notes ?? "") && patch(x.id, { notes: e.target.value })} rows={2} className="w-48 rounded-lg border border-border bg-background px-2 py-1 text-xs" /></td>
              <td className="p-2 text-right">{statut !== "CONVERTIE" && <div className="flex flex-col items-end gap-1">
                <a href={`mailto:${x.email}?subject=${encodeURIComponent(`Votre essai de Cabinet 360 pour ${x.cabinet}`)}`} onClick={() => patch(x.id, { relancee: true })} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs"><Mail size={12} /> Écrire</a>
                <button onClick={() => convertir(x)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-xs text-[#FFFFFF]"><UserPlus size={12} /> Créer le cabinet</button></div>}</td>
            </tr>); })}</tbody>
        </table>
        {!liste.length && <p className="text-sm text-muted-foreground">Aucune demande.</p>}
      </div>
    </div>
  );
}
