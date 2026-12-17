"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Play, Trash2, Wand2 } from "lucide-react";
import { toast } from "@/lib/toast";

// ─────────────────────────────────────────────────────────────────────────────
// Agents personnalisés : le cabinet écrit ses propres agents en langage
// courant (ses méthodes, ses contrôles, ses courriers), puis les lance sur un
// dossier, sur tout le portefeuille ou sur la vue d'ensemble du cabinet.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Agent = { id: string; nom: string; description: string | null; consignes: string; portee: "DOSSIER" | "PORTEFEUILLE" | "CABINET"; frequence: string; actif: boolean; dernierLancementAt: string | null };
type Sortie = { clientId: string | null; dossier: string; texte: string };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const PORTEES = { DOSSIER: "Un dossier à la fois", PORTEFEUILLE: "Tous les dossiers actifs (25 au plus par passage)", CABINET: "Vue d'ensemble du cabinet" };

const MODELES = [
  { nom: "Contrôle TVA du mois", portee: "DOSSIER", consignes: "Vérifie la cohérence de la TVA du dernier mois : chiffre d'affaires du mois, charges, déclarations TVA en attente ou en retard. Signale toute incohérence entre l'activité et les déclarations, et les justificatifs à réclamer." },
  { nom: "Lettre de fin d'exercice au client", portee: "DOSSIER", consignes: "Rédige un courrier au dirigeant pour préparer la clôture annuelle : rappelle les demandes encore ouvertes, les pièces à fournir (inventaire, relevés au 31/12, factures non parvenues), les échéances fiscales à venir. Ton courtois et concret." },
  { nom: "Revue des dossiers à risque", portee: "CABINET", consignes: "Classe les dossiers qui demandent une attention cette semaine : déclarations proches ou en retard, demandes en retard, honoraires impayés, écritures à valider. Pour chacun, propose la prochaine action et qui devrait s'en charger." },
  { nom: "Opportunités de mission", portee: "PORTEFEUILLE", consignes: "Pour ce dossier, repère les opportunités de mission complémentaire justifiées par les chiffres (paie si charges de personnel sans mission paie, conseil si résultat en baisse, prévisionnel si croissance forte…). Ne propose rien que le contexte ne justifie pas." },
] as const;

export default function AgentsPersonnalisesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [nom, setNom] = useState("");
  const [consignes, setConsignes] = useState("");
  const [portee, setPortee] = useState<Agent["portee"]>("DOSSIER");
  const [frequence, setFrequence] = useState("MANUELLE");
  const [cible, setCible] = useState<Record<string, string>>({});
  const [sorties, setSorties] = useState<{ agent: string; sorties: Sortie[] } | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);

  const charger = useCallback(() => { fetch("/api/agents/personnalises").then((r) => r.json()).then((d) => setAgents(d.agents ?? [])).catch(() => {}); }, []);
  useEffect(() => {
    charger();
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients(d.clients ?? [])).catch(() => {});
  }, [charger]);

  const creer = async () => {
    setOccupe("creer");
    try {
      const r = await fetch("/api/agents/personnalises", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nom, consignes, portee, frequence }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success("Agent créé"); setNom(""); setConsignes(""); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const lancer = async (a: Agent) => {
    setOccupe(a.id); setSorties(null);
    try {
      const r = await fetch(`/api/agents/personnalises/${a.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: cible[a.id] || clients[0]?.id }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      setSorties({ agent: d.agent, sorties: d.sorties }); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const supprimer = async (a: Agent) => {
    if (!confirm(`Supprimer l'agent « ${a.nom} » ?`)) return;
    await fetch(`/api/agents/personnalises/${a.id}`, { method: "DELETE" });
    charger();
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Wand2 className="h-6 w-6" /> Agents personnalisés</h1>
        <p className="page-subtitle">Écrivez un agent comme vous briefez un collaborateur. Il lit le dossier (écritures, échéances, demandes, réunions, messages) et rend son travail ; rien n&apos;est modifié sans vous.</p>
      </div>

      <div className="apix-card space-y-3 p-5">
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-muted-foreground">Partir d&apos;un modèle :</span>
          {MODELES.map((m) => <button key={m.nom} onClick={() => { setNom(m.nom); setConsignes(m.consignes); setPortee(m.portee); }} className="rounded-full border px-3 py-1 text-xs hover:bg-muted">{m.nom}</button>)}
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex-1 text-sm">Nom<br /><input value={nom} onChange={(e) => setNom(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" /></label>
          <label className="text-sm">Portée<br /><select value={portee} onChange={(e) => setPortee(e.target.value as Agent["portee"])} className="mt-1 rounded-lg border bg-background px-3 py-2">{Object.entries(PORTEES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Déclenchement<br /><select value={frequence} onChange={(e) => setFrequence(e.target.value)} className="mt-1 rounded-lg border bg-background px-3 py-2"><option value="MANUELLE">Quand je le lance</option><option value="MENSUELLE">Chaque mois (le 5)</option></select></label>
        </div>
        <textarea value={consignes} onChange={(e) => setConsignes(e.target.value)} rows={4} placeholder="Ce que l'agent doit faire, contrôler ou rédiger, comme vous l'expliqueriez à un collaborateur." className="w-full rounded-lg border bg-background px-3 py-2 text-sm" />
        <button onClick={creer} disabled={!!occupe || !nom.trim() || consignes.trim().length < 20} className="apix-btn-primary flex items-center gap-2">{occupe === "creer" && <Loader2 className="h-4 w-4 animate-spin" />}Créer l&apos;agent</button>
      </div>

      <div className="space-y-3">
        {agents.length === 0 && <p className="text-sm text-muted-foreground">Aucun agent pour l&apos;instant : partez d&apos;un modèle ci-dessus.</p>}
        {agents.map((a) => (
          <div key={a.id} className="apix-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="font-semibold">{a.nom}</p>
                <p className="text-xs text-muted-foreground">{PORTEES[a.portee]} · {a.frequence === "MENSUELLE" ? "chaque mois" : "manuel"}{a.dernierLancementAt ? ` · dernier lancement ${new Date(a.dernierLancementAt).toLocaleString("fr-FR")}` : ""}</p>
                <p className="mt-2 text-sm text-muted-foreground">{a.consignes}</p>
              </div>
              <div className="flex items-center gap-2">
                {a.portee === "DOSSIER" && <select value={cible[a.id] ?? ""} onChange={(e) => setCible((c) => ({ ...c, [a.id]: e.target.value }))} className="rounded-lg border bg-background px-2 py-1.5 text-sm">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select>}
                <button onClick={() => lancer(a)} disabled={!!occupe} className="apix-btn-primary flex items-center gap-1 text-sm">{occupe === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}Lancer</button>
                <button onClick={() => supprimer(a)} className="p-1 text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {sorties && (
        <div className="apix-card space-y-4 p-5">
          <h2 className="font-semibold">Résultat — {sorties.agent}</h2>
          {sorties.sorties.map((s, i) => (
            <div key={i} className="border-t pt-3"><p className="text-xs font-semibold uppercase text-muted-foreground">{s.dossier}</p><p className="mt-1 whitespace-pre-wrap text-sm">{s.texte}</p></div>
          ))}
        </div>
      )}
    </div>
  );
}
