"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Link2, ShieldOff, Users } from "lucide-react";
import { confirmer } from "@/components/ui/Confirmation";

// ─────────────────────────────────────────────────────────────────────────────
// Portails clients, vue du cabinet. Cette page était une maquette (« Mamadou
// Traoré », dépôt de fichier simulé, calendrier « bientôt disponible ») : elle
// liste désormais les vrais portails des dossiers. Chaque client accède au sien
// par un lien personnel : missions, échéances, dépôt de pièces, pièces
// demandées, saisie des recettes et dépenses, déclarations, documents, factures
// d'honoraires et échanges avec le cabinet.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName: string | null; firstName: string | null; lastName: string | null; portalEnabled: boolean; portalCreatedAt: string | null; isActive: boolean; portailConfig?: { segment?: string } | null };

const nom = (c: Client) => c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—";
const SEGMENT: Record<string, string> = { TPE: "TPE", PME: "PME", GRANDE_ENTREPRISE: "Grande entreprise" };

export default function PortailsClientsPage() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [filtre, setFiltre] = useState("");
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState<string | null>(null);
  const charger = useCallback(async () => {
    const r = await fetch("/api/clients?limit=500&isActive=true");
    const d = await r.json().catch(() => ({}));
    if (r.ok) setClients(d.clients ?? []); else setMsg(d.error ?? "Chargement impossible.");
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const lien = async (c: Client, ouvrir: boolean) => {
    setOccupe(c.id);
    const r = await fetch(`/api/clients/${c.id}/portal-link`);
    const d = await r.json().catch(() => ({}));
    setOccupe(null);
    if (!r.ok || !d.url) { setMsg(d.error ?? "Le portail de ce dossier n'est pas activé."); return; }
    if (ouvrir) window.open(d.url, "_blank", "noopener,noreferrer");
    else { await navigator.clipboard.writeText(d.url).catch(() => undefined); setMsg(`Lien du portail de ${nom(c)} copié : transmettez-le au client par un canal sûr. Il vaut accès à son espace.`); }
  };
  const action = async (c: Client, a: "regenerate" | "revoke") => {
    const texte = a === "revoke" ? `Couper le portail de ${nom(c)} ? Le lien actuel cessera immédiatement de fonctionner.` : c.portalEnabled ? `Créer un nouveau lien pour ${nom(c)} ? L'ancien lien cessera immédiatement de fonctionner.` : `Activer le portail de ${nom(c)} ?`;
    if (!(await confirmer(texte))) return;
    setOccupe(c.id);
    const r = await fetch(`/api/clients/${c.id}/portal-link`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: a }) });
    const d = await r.json().catch(() => ({}));
    setOccupe(null);
    setMsg(r.ok ? (a === "revoke" ? "Portail coupé." : "Nouveau lien créé : copiez-le pour le transmettre au client.") : d.error ?? "Action impossible.");
    void charger();
  };

  const liste = (clients ?? []).filter((c) => !filtre || nom(c).toLowerCase().includes(filtre.toLowerCase()));
  const actifs = (clients ?? []).filter((c) => c.portalEnabled).length;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Users /> Portails clients</h1>
        <p className="page-subtitle">Chaque dossier dispose d&apos;un espace personnel : missions et échéances, dépôt de pièces et réponses aux demandes du cabinet, saisie des recettes et dépenses, déclarations, documents, factures d&apos;honoraires et échanges avec le cabinet. Le contenu s&apos;adapte au profil choisi (TPE, PME, grande entreprise) dans la fiche du dossier.</p>
      </div>
      {msg && <p className="rounded-lg bg-muted/60 p-3 text-sm">{msg}</p>}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold">{clients ? `${actifs} portail(s) actif(s) sur ${clients.length} dossier(s)` : "Chargement…"}</span>
        <input className="w-64 rounded border p-1.5" placeholder="Rechercher un dossier" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
        <Link className="underline" href="/comptabilite/pieces-a-reclamer">Pièces à réclamer</Link>
        <Link className="underline" href="/clients/rappels">Rappels d&apos;échéances</Link>
      </div>
      <div className="apix-card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-3">Dossier</th><th>Profil</th><th>Portail</th><th className="text-right pr-3">Actions</th></tr></thead>
          <tbody>{liste.map((c) => <tr key={c.id} className="border-b">
            <td className="p-3"><Link className="font-semibold hover:underline" href={`/clients/${c.id}`}>{nom(c)}</Link></td>
            <td>{SEGMENT[c.portailConfig?.segment ?? ""] ?? "—"}</td>
            <td>{c.portalEnabled ? <span className="text-emerald-700">actif{c.portalCreatedAt ? ` depuis le ${new Date(c.portalCreatedAt).toLocaleDateString("fr-FR")}` : ""}</span> : <span className="text-muted-foreground">non activé</span>}</td>
            <td className="space-x-3 whitespace-nowrap pr-3 text-right">
              {c.portalEnabled ? <>
                <button disabled={occupe === c.id} className="inline-flex items-center gap-1 underline" onClick={() => void lien(c, true)}><ExternalLink size={14} /> ouvrir</button>
                <button disabled={occupe === c.id} className="inline-flex items-center gap-1 underline" onClick={() => void lien(c, false)}><Link2 size={14} /> copier le lien</button>
                <button disabled={occupe === c.id} className="underline text-muted-foreground" onClick={() => void action(c, "regenerate")}>nouveau lien</button>
                <button disabled={occupe === c.id} className="inline-flex items-center gap-1 underline text-red-700" onClick={() => void action(c, "revoke")}><ShieldOff size={14} /> couper</button>
              </> : <button disabled={occupe === c.id} className="underline text-emerald-700" onClick={() => void action(c, "regenerate")}>activer le portail</button>}
            </td>
          </tr>)}{clients && !liste.length && <tr><td className="p-3 text-muted-foreground" colSpan={4}>Aucun dossier.</td></tr>}</tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Chaque consultation ou création de lien est inscrite au journal d&apos;activité du cabinet. Le profil du portail et les modules affichés au client se règlent dans la fiche du dossier.</p>
    </div>
  );
}
