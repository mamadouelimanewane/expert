"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, Check, ListChecks, Loader2, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { confirmer } from "@/components/ui/Confirmation";

// ─────────────────────────────────────────────────────────────────────────────
// Liste de demandes vivante : le cabinet envoie des demandes au client (seules
// ou par modèle de mission), le client répond depuis son portail, un contrôle
// automatique trie les réponses, les relances partent toutes seules.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Lot = { id: string; libelle: string; description: string; nombre: number };
type Doc = { id: string; originalName: string | null; fileName: string; fileUrl: string };
type Demande = {
  id: string; clientId: string; client: string; titre: string | null; details: string; categorie: string | null; statut: string; echeance: string | null;
  relances: number; derniereRelanceAt: string | null; documentIds: string[]; reponseClient: string | null; motifRejet: string | null;
  controle: { dernier?: { conforme: boolean; alertes: string[] } } | null;
};

const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const ETATS: Record<string, [string, string]> = {
  A_ENVOYER: ["Brouillon", "bg-muted text-muted-foreground"], ENVOYEE: ["Envoyée", "bg-amber-100 text-[#92400E]"],
  A_REVOIR: ["À revoir", "bg-red-100 text-[#991B1B]"], REPONSE_RECUE: ["Réponse reçue", "bg-sky-100 text-[#075985]"], TRAITEE: ["Validée", "bg-emerald-100 text-[#065F46]"],
};

export default function DemandesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [lots, setLots] = useState<Lot[]>([]);
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [docs, setDocs] = useState<Map<string, Doc>>(new Map());
  const [filtre, setFiltre] = useState("ouvertes");
  const [titre, setTitre] = useState("");
  const [details, setDetails] = useState("");
  const [lot, setLot] = useState("");
  const [echeance, setEcheance] = useState("");
  const [occupe, setOccupe] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients(d.clients ?? [])).catch(() => {});
  }, []);

  const charger = useCallback(() => {
    fetch(`/api/demandes${clientId ? `?clientId=${clientId}` : ""}`).then((r) => r.json()).then((d) => {
      setLots(d.lots ?? []); setDemandes(d.demandes ?? []);
      setDocs(new Map((d.documents ?? []).map((x: Doc) => [x.id, x])));
    }).catch(() => {});
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const visibles = useMemo(() => demandes.filter((d) => filtre === "toutes" || (filtre === "ouvertes" ? d.statut !== "TRAITEE" : d.statut === filtre)), [demandes, filtre]);
  const compte = (s: string) => demandes.filter((d) => d.statut === s).length;

  const creer = async (envoyer: boolean) => {
    if (!clientId) { toast.info("Choisissez d'abord un client."); return; }
    setOccupe("creer");
    try {
      const r = await fetch("/api/demandes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, lot: lot || undefined, titre, details, echeance: echeance || undefined, envoyer }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success(`${d.creees} demande(s) ${envoyer ? "envoyée(s) au client" : "créée(s) en brouillon"}`);
      setTitre(""); setDetails(""); setLot(""); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const agir = async (ids: string[], action: string, motif?: string) => {
    setOccupe(`${action}-${ids[0]}`);
    try {
      const r = await fetch("/api/demandes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action, motif }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><ListChecks className="h-6 w-6" /> Demandes aux clients</h1>
        <p className="page-subtitle">Liste de demandes vivante : le client répond depuis son portail, chaque réponse est contrôlée automatiquement, les relances partent seules à l&apos;approche de l&apos;échéance.</p>
      </div>

      <div className="apix-card space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Client<br />
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">
              <option value="">Tous les clients</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
            </select>
          </label>
          <label className="text-sm">Modèle de mission<br />
            <select value={lot} onChange={(e) => setLot(e.target.value)} className="mt-1 rounded-lg border bg-background px-3 py-2">
              <option value="">Demande unique</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.libelle} ({l.nombre} demandes)</option>)}
            </select>
          </label>
          {!lot && <label className="flex-1 text-sm">Demande<br /><input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. Relevé bancaire de mars" className="mt-1 w-full rounded-lg border bg-background px-3 py-2" /></label>}
          <label className="text-sm">Échéance<br /><input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} className="mt-1 rounded-lg border bg-background px-3 py-2" /></label>
        </div>
        {!lot && <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Précisions pour le client (facultatif)" className="w-full rounded-lg border bg-background px-3 py-2 text-sm" />}
        <div className="flex gap-2">
          <button disabled={!!occupe} onClick={() => creer(true)} className="apix-btn-primary flex items-center gap-2 text-sm">{occupe === "creer" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Créer et envoyer</button>
          <button disabled={!!occupe} onClick={() => creer(false)} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><Plus className="h-4 w-4" />Brouillon</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {[["ouvertes", "Ouvertes"], ["A_REVOIR", `À revoir (${compte("A_REVOIR")})`], ["REPONSE_RECUE", `Réponses reçues (${compte("REPONSE_RECUE")})`], ["ENVOYEE", `En attente du client (${compte("ENVOYEE")})`], ["A_ENVOYER", `Brouillons (${compte("A_ENVOYER")})`], ["TRAITEE", "Validées"], ["toutes", "Toutes"]].map(([id, l]) => (
          <button key={id} onClick={() => setFiltre(id)} className={cn("rounded-full border px-3 py-1", filtre === id && "bg-primary text-primary-foreground")}>{l}</button>
        ))}
        {compte("A_ENVOYER") > 0 && <button onClick={() => agir(demandes.filter((d) => d.statut === "A_ENVOYER").map((d) => d.id), "envoyer")} className="ml-auto rounded-lg border px-3 py-1">Envoyer tous les brouillons</button>}
      </div>

      <div className="apix-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-3">Demande</th><th>Client</th><th>Échéance</th><th>État</th><th>Réponse</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody>
            {visibles.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Aucune demande.</td></tr>}
            {visibles.map((d) => {
              const [lib, cls] = ETATS[d.statut] ?? ETATS.ENVOYEE;
              const retard = d.echeance && new Date(d.echeance) < new Date() && ["ENVOYEE", "A_REVOIR"].includes(d.statut);
              return (
                <tr key={d.id} className="border-t align-top">
                  <td className="p-3"><div className="font-medium">{d.titre ?? d.details}</div>{d.categorie && <div className="text-xs text-muted-foreground">{d.categorie}</div>}</td>
                  <td className="py-3">{d.client}</td>
                  <td className={cn("py-3 whitespace-nowrap", retard && "font-semibold text-red-600")}>{d.echeance ? new Date(d.echeance).toLocaleDateString("fr-FR") : "—"}{d.relances > 0 && <div className="text-xs text-muted-foreground">{d.relances} relance(s)</div>}</td>
                  <td className="py-3"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span></td>
                  <td className="max-w-xs py-3 text-xs">
                    {d.reponseClient && <p className="mb-1">« {d.reponseClient} »</p>}
                    {d.documentIds.map((id) => docs.get(id)).filter(Boolean).map((x) => <a key={x!.id} href={x!.fileUrl} target="_blank" rel="noreferrer" className="block underline">{x!.originalName ?? x!.fileName}</a>)}
                    {d.controle?.dernier && !d.controle.dernier.conforme && <p className="mt-1 text-red-600">Contrôle : {d.controle.dernier.alertes.join(" ")}</p>}
                    {d.statut === "A_REVOIR" && d.motifRejet && !d.controle?.dernier?.alertes?.length && <p className="mt-1 text-red-600">{d.motifRejet}</p>}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {d.statut === "A_ENVOYER" && <button title="Envoyer" onClick={() => agir([d.id], "envoyer")} className="rounded p-1 hover:bg-muted"><Send className="h-4 w-4" /></button>}
                    {["REPONSE_RECUE", "A_REVOIR"].includes(d.statut) && <button title="Valider" onClick={() => agir([d.id], "valider")} className="rounded p-1 text-emerald-600 hover:bg-muted"><Check className="h-4 w-4" /></button>}
                    {["REPONSE_RECUE", "A_REVOIR"].includes(d.statut) && <button title="Demander un complément" onClick={() => { const m = prompt("Que doit corriger ou compléter le client ?"); if (m) agir([d.id], "rejeter", m); }} className="rounded p-1 text-red-600 hover:bg-muted"><X className="h-4 w-4" /></button>}
                    {["ENVOYEE", "A_REVOIR"].includes(d.statut) && <button title="Relancer maintenant" onClick={() => agir([d.id], "relancer")} className="rounded p-1 hover:bg-muted"><BellRing className="h-4 w-4" /></button>}
                    <button title="Supprimer" onClick={async () => { if ((await confirmer("Supprimer cette demande ?"))) agir([d.id], "supprimer"); }} className="rounded p-1 text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
