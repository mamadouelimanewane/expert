"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Landmark } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, json, REGIME, TYPES } from "@/components/secteur-public/outils";
import { Portefeuille } from "@/components/secteur-public/Portefeuille";
import { Gouvernance } from "@/components/secteur-public/Gouvernance";
import { Controles } from "@/components/secteur-public/Controles";
import { Budget } from "@/components/secteur-public/Budget";
import { Matieres } from "@/components/secteur-public/Matieres";
import { Comptes } from "@/components/secteur-public/Comptes";

type Client = { id: string; nom: string; type: string; secteurPublic: string | null; tutelle: string | null };
type Onglet = "portefeuille" | "gouvernance" | "controles" | "budget" | "comptes" | "matieres";
const LIBELLES: Record<Onglet, string> = { portefeuille: "Portefeuille", gouvernance: "Gouvernance", controles: "Contrôles et recommandations", budget: "Budget et exécution", comptes: "Comptes de fin d'exercice", matieres: "Comptabilité des matières" };

export default function SecteurPublicPage() {
  const { data: session } = useSession();
  const role = String((session?.user as { role?: string } | undefined)?.role ?? "");
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [onglet, setOnglet] = useState<Onglet>("portefeuille");
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [tutelle, setTutelle] = useState("");

  const chargerClients = () => json("/api/secteur-public/clients").then((d) => setClients(d.clients)).catch(() => {});
  useEffect(() => { chargerClients(); }, []);
  const client = clients.find((c) => c.id === clientId);
  useEffect(() => { setTutelle(client?.tutelle ?? ""); }, [client?.id, client?.tutelle]);

  const qualifier = async (secteurPublic: string | null) => {
    try { await json("/api/secteur-public/clients", { method: "PATCH", body: JSON.stringify({ clientId, secteurPublic, tutelle }) }); await chargerClients(); toast.success(secteurPublic ? "Catégorie enregistrée" : "Client retiré du secteur public"); } catch (e) { toast.error((e as Error).message); }
  };
  const ouvrir = (id: string) => { setClientId(id); setOnglet("gouvernance"); };
  const publicCompta = client?.secteurPublic ? REGIME[client.secteurPublic] === "PUBLIC" : false;
  const onglets: Onglet[] = client?.secteurPublic ? ["portefeuille", "gouvernance", "controles", ...(publicCompta ? (["budget", "comptes", "matieres"] as Onglet[]) : (["matieres"] as Onglet[]))] : ["portefeuille"];
  const actif = onglets.includes(onglet) ? onglet : "portefeuille";

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Landmark /> Secteur public et entreprises publiques</h1>
        <p className="page-subtitle">Pour les entités du secteur parapublic (loi d'orientation n° 2022-08) : gouvernance et organes, suivi des recommandations des organes de contrôle, programme du commissaire aux comptes, exécution du budget en comptabilité publique et comptabilité des matières.</p>
      </div>

      <div className="apix-card flex flex-wrap items-end gap-4 p-4">
        <label className="text-sm font-medium">Entité
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${champ} mt-1 block min-w-72`}>
            <option value="">Toutes (portefeuille)</option>
            <optgroup label="Entités publiques">{clients.filter((c) => c.secteurPublic).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</optgroup>
            <optgroup label="Autres clients">{clients.filter((c) => !c.secteurPublic).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</optgroup>
          </select>
        </label>
        <label className="text-sm font-medium">Exercice
          <input type="number" value={exercice} onChange={(e) => setExercice(Number(e.target.value) || new Date().getFullYear())} className={`${champ} mt-1 block w-28`} />
        </label>
        {client && (
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label className="font-medium">Catégorie
              <select value={client.secteurPublic ?? ""} onChange={(e) => qualifier(e.target.value || null)} className={`${champ} mt-1 block`}>
                <option value="">Pas une entité publique</option>
                {Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="font-medium">Ministère de tutelle
              <input value={tutelle} onChange={(e) => setTutelle(e.target.value)} onBlur={() => client.secteurPublic && tutelle !== (client.tutelle ?? "") && qualifier(client.secteurPublic)} placeholder="ex. Ministère des Finances" className={`${champ} mt-1 block w-64`} />
            </label>
          </div>
        )}
      </div>

      {client?.secteurPublic && <p className="text-sm text-muted-foreground">{TYPES[client.secteurPublic as keyof typeof TYPES]} · {publicCompta ? "comptabilité publique : budget, ordonnateur et agent comptable" : "comptabilité SYSCOHADA (production et audit dans les modules habituels)"}. Régime usuel, à confirmer par le texte de création.</p>}

      <div className="flex flex-wrap gap-2">{onglets.map((o) => <button key={o} onClick={() => setOnglet(o)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${actif === o ? "bg-primary text-[#FFFFFF]" : "border border-border"}`}>{LIBELLES[o]}</button>)}</div>

      {actif === "portefeuille" && <Portefeuille exercice={exercice} ouvrir={ouvrir} />}
      {client?.secteurPublic && actif === "gouvernance" && <Gouvernance clientId={client.id} exercice={exercice} nom={client.nom} />}
      {client?.secteurPublic && actif === "controles" && <Controles clientId={client.id} exercice={exercice} />}
      {client?.secteurPublic && actif === "budget" && <Budget clientId={client.id} exercice={exercice} nom={client.nom} role={role} />}
      {client?.secteurPublic && actif === "comptes" && <Comptes clientId={client.id} exercice={exercice} nom={client.nom} role={role} />}
      {client?.secteurPublic && actif === "matieres" && <Matieres clientId={client.id} nom={client.nom} />}
      {client && !client.secteurPublic && <p className="apix-card p-6 text-sm text-muted-foreground">Choisissez la catégorie de ce client pour ouvrir son dossier d'entité publique.</p>}
    </div>
  );
}
