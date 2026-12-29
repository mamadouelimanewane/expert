"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle, PhoneCall, Sparkles } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Vide, type ClientCourt } from "@/components/financement/ui";
import { dateHeureFr, LIBELLE_PRIORITE, TON_PRIORITE } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Appel = { id: string; recuLe: string; nom: string; telephone: string | null; client: string | null; objet: string; message: string; rappelerAvant: string | null; priorite: keyof typeof TON_PRIORITE; statut: string; destinataireId: string | null; brouillon: string | null; whatsapp: string | null; appeler: string | null };
type Reponse = { appels: Appel[]; clients: ClientCourt[]; membres: { id: string; nom: string }[] };
const VIDE = { nom: "", telephone: "", clientId: "", objet: "", message: "", rappelerAvant: "", priorite: "NORMALE", destinataireId: "" };
const STATUTS: Record<string, string> = { A_RAPPELER: "À rappeler", TRANSMIS: "Transmis", RAPPELE: "Rappelé", CLOS: "Clos" };

export default function AppelsPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [f, setF] = useState(VIDE);
  const [occupe, setOccupe] = useState<string | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/appels").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const ajouter = async () => {
    if (!f.nom.trim()) return toast.error("Indiquez qui a appelé.");
    try {
      await appel("/api/secretariat/appels", { method: "POST", body: JSON.stringify({ ...f, clientId: f.clientId || null, destinataireId: f.destinataireId || null, rappelerAvant: f.rappelerAvant || null }) });
      setF(VIDE); toast.success(f.destinataireId ? "Message transmis." : "Message enregistré."); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const maj = async (id: string, data: Record<string, unknown>) => {
    setOccupe(id);
    try { await appel(`/api/secretariat/appels/${id}`, { method: "PUT", body: JSON.stringify(data) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };
  const choisirClient = (id: string) => {
    const c = d?.clients.find((x) => x.id === id);
    setF((x) => ({ ...x, clientId: id, nom: x.nom || c?.nom || "" }));
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Appels et messages" description="Notez l'appel en quelques secondes et transmettez-le au bon collaborateur, qui est prévenu. Les rappels en retard remontent dans le point du matin. Une réponse WhatsApp peut être préparée : elle s'ouvre dans WhatsApp, rien n'est envoyé automatiquement." />
      <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-4">
        <label className="block text-sm font-medium">Dossier<select className={champ} value={f.clientId} onChange={(e) => choisirClient(e.target.value)}><option value="">Hors dossier</option>{d?.clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
        <label className="block text-sm font-medium">Qui a appelé<input className={champ} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
        <label className="block text-sm font-medium">Téléphone<input className={champ} value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} inputMode="tel" /></label>
        <label className="block text-sm font-medium">Objet<input className={champ} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} /></label>
        <label className="block text-sm font-medium md:col-span-2">Message<textarea className={champ} rows={2} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
        <label className="block text-sm font-medium">Pour<select className={champ} value={f.destinataireId} onChange={(e) => setF({ ...f, destinataireId: e.target.value })}><option value="">Secrétariat</option>{d?.membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm font-medium">Rappeler avant<input type="date" className={champ} value={f.rappelerAvant} onChange={(e) => setF({ ...f, rappelerAvant: e.target.value })} /></label>
          <label className="block text-sm font-medium">Priorité<select className={champ} value={f.priorite} onChange={(e) => setF({ ...f, priorite: e.target.value })}><option value="NORMALE">Normale</option><option value="HAUTE">Haute</option><option value="URGENTE">Urgente</option></select></label>
        </div>
        <div className="md:col-span-4 flex justify-end"><button onClick={ajouter} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer le message</button></div>
      </div>
      {!d ? <LoadingState label="Chargement…" /> : d.appels.length === 0 ? <Vide>Aucun message.</Vide> : (
        <div className="space-y-3">
          {d.appels.map((a) => (
            <div key={a.id} className={`apix-card p-4 ${["RAPPELE", "CLOS"].includes(a.statut) ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{a.nom}{a.client && a.client !== a.nom ? <span className="font-normal text-muted-foreground"> · {a.client}</span> : null}</p>
                  <p className="text-xs text-muted-foreground">{dateHeureFr(a.recuLe)}{a.telephone ? ` · ${a.telephone}` : ""}{a.rappelerAvant ? ` · à rappeler avant le ${dateFr(a.rappelerAvant)}` : ""}</p>
                  {(a.objet || a.message) && <p className="mt-1 text-sm">{a.objet && <strong>{a.objet} — </strong>}{a.message}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Pastille ton={TON_PRIORITE[a.priorite]}>{LIBELLE_PRIORITE[a.priorite]}</Pastille>
                  <select className="rounded-lg border border-border bg-background px-2 py-1 text-xs" value={a.statut} onChange={(e) => maj(a.id, { statut: e.target.value })}>{Object.entries(STATUTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select className="rounded-lg border border-border bg-background px-2 py-1 text-xs" value={a.destinataireId ?? ""} onChange={(e) => maj(a.id, { destinataireId: e.target.value || null })}><option value="">Secrétariat</option>{d.membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
                {a.appeler && <a href={`tel:+${a.appeler}`} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"><PhoneCall className="h-3 w-3" />Appeler</a>}
                <button disabled={occupe === a.id} onClick={() => maj(a.id, { proposerBrouillon: true })} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"><Sparkles className="h-3 w-3" />{occupe === a.id ? "…" : "Préparer une réponse"}</button>
              </div>
              {a.brouillon !== null && (
                <div className="mt-3 space-y-2">
                  <textarea className={champ} rows={3} defaultValue={a.brouillon} onBlur={(e) => e.target.value !== a.brouillon && maj(a.id, { brouillon: e.target.value })} />
                  {a.whatsapp ? <a href={a.whatsapp} target="_blank" rel="noopener noreferrer" className="apix-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs"><MessageCircle className="h-3 w-3" />Ouvrir dans WhatsApp</a> : <p className="text-xs text-muted-foreground">Ajoutez un numéro pour ouvrir la réponse dans WhatsApp.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
