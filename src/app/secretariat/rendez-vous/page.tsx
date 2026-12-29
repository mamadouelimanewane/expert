"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Plus, Sparkles, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, Pastille, Vide } from "@/components/financement/ui";
import { copier, dateHeureFr } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";
import type { CompteRendu } from "@/lib/secretariat/compte-rendu";
import type { ObjetRdv, Plage } from "@/lib/secretariat/rdv";

type Reglage = { actif: boolean; organisateurId: string | null; dureeMinutes: number; delaiMinHeures: number; horizonJours: number; plages: Plage[]; objets: ObjetRdv[]; lieu: string };
type Reunion = { id: string; title: string; startTime: string; status: string; client: string | null; origine: string | null; aCompteRendu: boolean; notes: string | null };
type Reponse = { reglage: Reglage; membres: { id: string; nom: string }[]; creneaux: string[]; reunions: Reunion[] };
const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export default function RendezVousPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [r, setR] = useState<Reglage | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/rdv").then((x) => { setD(x); setR(x.reglage); }).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async () => {
    if (!r) return;
    try { await appel("/api/secretariat/rdv", { method: "PUT", body: JSON.stringify(r) }); toast.success("Réglages enregistrés."); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const statut = async (id: string, status: string) => {
    try { await appel(`/api/secretariat/reunions/${id}`, { method: "PUT", body: JSON.stringify({ mode: "statut", status }) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  if (!d || !r) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const maintenant = Date.now();
  const aVenir = d.reunions.filter((x) => new Date(x.startTime).getTime() >= maintenant - 3_600_000);
  const passees = d.reunions.filter((x) => new Date(x.startTime).getTime() < maintenant - 3_600_000).reverse();

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Rendez-vous et comptes rendus" description="Ouvrez la prise de rendez-vous en ligne : vos clients choisissent un créneau libre depuis leur portail, avec la liste des documents à apporter. Après la réunion, collez vos notes : l'IA propose le compte rendu (résumé, décisions, actions), que vous relisez avant de l'adresser au client." />
      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <section className="apix-card space-y-4 p-5">
          <h2 className="font-semibold">Prise de rendez-vous en ligne</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.actif} onChange={(e) => setR({ ...r, actif: e.target.checked })} />Ouverte aux clients sur leur portail</label>
          <label className="block text-sm font-medium">Reçoit les rendez-vous<select className={champ} value={r.organisateurId ?? ""} onChange={(e) => setR({ ...r, organisateurId: e.target.value || null })}><option value="">Choisir…</option>{d.membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-sm font-medium">Durée (min)<input type="number" className={champ} value={r.dureeMinutes} onChange={(e) => setR({ ...r, dureeMinutes: Number(e.target.value) })} /></label>
            <label className="block text-sm font-medium">Délai (h)<input type="number" className={champ} value={r.delaiMinHeures} onChange={(e) => setR({ ...r, delaiMinHeures: Number(e.target.value) })} /></label>
            <label className="block text-sm font-medium">Horizon (j)<input type="number" className={champ} value={r.horizonJours} onChange={(e) => setR({ ...r, horizonJours: Number(e.target.value) })} /></label>
          </div>
          <label className="block text-sm font-medium">Lieu<input className={champ} value={r.lieu} onChange={(e) => setR({ ...r, lieu: e.target.value })} placeholder="Adresse du cabinet ou lien de visio" /></label>
          <div>
            <p className="text-sm font-medium">Plages d&apos;ouverture (heure de Dakar/Abidjan)</p>
            {r.plages.map((p, i) => (
              <div key={i} className="mt-1 flex items-center gap-2">
                <select className="rounded-lg border border-border bg-background px-2 py-1 text-sm" value={p.jour} onChange={(e) => setR({ ...r, plages: r.plages.map((x, j) => (j === i ? { ...x, jour: Number(e.target.value) } : x)) })}>{JOURS.map((j, k) => <option key={k} value={k}>{j}</option>)}</select>
                <input type="time" className="rounded-lg border border-border bg-background px-2 py-1 text-sm" value={p.debut} onChange={(e) => setR({ ...r, plages: r.plages.map((x, j) => (j === i ? { ...x, debut: e.target.value } : x)) })} />
                <input type="time" className="rounded-lg border border-border bg-background px-2 py-1 text-sm" value={p.fin} onChange={(e) => setR({ ...r, plages: r.plages.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)) })} />
                <button onClick={() => setR({ ...r, plages: r.plages.filter((_, j) => j !== i) })} aria-label="Retirer la plage"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </div>
            ))}
            <button onClick={() => setR({ ...r, plages: [...r.plages, { jour: 1, debut: "09:00", fin: "12:00" }] })} className="mt-2 inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter une plage</button>
          </div>
          <div>
            <p className="text-sm font-medium">Objets proposés et documents à apporter</p>
            {r.objets.map((o, i) => (
              <div key={i} className="mt-2 rounded-lg border border-border p-2">
                <div className="flex gap-2"><input className="flex-1 rounded border border-border bg-background px-2 py-1 text-sm" value={o.libelle} onChange={(e) => setR({ ...r, objets: r.objets.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)) })} /><button onClick={() => setR({ ...r, objets: r.objets.filter((_, j) => j !== i) })} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
                <input className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs" value={o.documents.join(" ; ")} placeholder="Documents séparés par ;" onChange={(e) => setR({ ...r, objets: r.objets.map((x, j) => (j === i ? { ...x, documents: e.target.value.split(";").map((s) => s.trim()).filter(Boolean) } : x)) })} />
              </div>
            ))}
            <button onClick={() => setR({ ...r, objets: [...r.objets, { cle: `OBJET${Date.now() % 100000}`, libelle: "Nouvel objet", documents: [] }] })} className="mt-2 inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter un objet</button>
          </div>
          <button onClick={enregistrer} className="apix-btn w-full rounded-lg px-4 py-2 text-sm">Enregistrer les réglages</button>
          {r.actif && <p className="text-xs text-muted-foreground">Prochains créneaux libres : {d.creneaux.length ? d.creneaux.slice(0, 4).map(dateHeureFr).join(", ") : "aucun avec ces réglages."}</p>}
        </section>
        <section className="space-y-4">
          <h2 className="font-semibold">À venir</h2>
          {aVenir.length === 0 ? <Vide>Aucune réunion prévue.</Vide> : aVenir.map((m) => <CarteReunion key={m.id} m={m} ouverte={ouverte === m.id} basculer={() => setOuverte(ouverte === m.id ? null : m.id)} statut={statut} />)}
          <h2 className="pt-2 font-semibold">30 derniers jours</h2>
          {passees.length === 0 ? <Vide>Aucune réunion récente.</Vide> : passees.map((m) => <CarteReunion key={m.id} m={m} ouverte={ouverte === m.id} basculer={() => setOuverte(ouverte === m.id ? null : m.id)} statut={statut} />)}
        </section>
      </div>
    </div>
  );
}

function CarteReunion({ m, ouverte, basculer, statut }: { m: Reunion; ouverte: boolean; basculer: () => void; statut: (id: string, s: string) => void }) {
  return (
    <div className="apix-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="font-medium">{m.title}</p><p className="text-xs text-muted-foreground">{dateHeureFr(m.startTime)}{m.client ? ` · ${m.client}` : ""}</p>{m.notes && <p className="mt-1 text-xs text-muted-foreground">{m.notes}</p>}</div>
        <div className="flex flex-wrap items-center gap-2">
          {m.origine === "PORTAIL" && <Pastille ton="bleu">Pris en ligne</Pastille>}
          {m.aCompteRendu && <Pastille ton="vert">Compte rendu</Pastille>}
          <select className="rounded-lg border border-border bg-background px-2 py-1 text-xs" value={m.status} onChange={(e) => statut(m.id, e.target.value)}><option value="PLANIFIE">Prévue</option><option value="TERMINE">Tenue</option><option value="ANNULE">Annulée</option></select>
          <button onClick={basculer} className="apix-btn-secondary rounded-lg px-2 py-1 text-xs">{ouverte ? "Fermer" : "Compte rendu"}</button>
        </div>
      </div>
      {ouverte && <EditeurCompteRendu id={m.id} />}
    </div>
  );
}

function EditeurCompteRendu({ id }: { id: string }) {
  const [notes, setNotes] = useState("");
  const [consentement, setConsentement] = useState(false);
  const [cr, setCr] = useState<CompteRendu | null>(null);
  const [texte, setTexte] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { appel<{ compteRendu: CompteRendu | null; texte: string | null }>(`/api/secretariat/reunions/${id}`).then((x) => { if (x.compteRendu) setCr({ resume: x.compteRendu.resume ?? "", decisions: x.compteRendu.decisions ?? [], actions: x.compteRendu.actions ?? [] }); setTexte(x.texte); }).catch(() => {}); }, [id]);

  const envoyer = async (corps: object) => {
    setOccupe(true);
    try { const x = await appel<{ compteRendu: CompteRendu; texte: string; valide: boolean }>(`/api/secretariat/reunions/${id}`, { method: "PUT", body: JSON.stringify(corps) }); setCr(x.compteRendu); setTexte(x.texte); if (x.valide) toast.success("Compte rendu validé."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      {!cr && (
        <>
          <textarea className={champ} rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes prises pendant la réunion, ou transcription" />
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} className="mt-0.5" />Les participants ont accepté que leurs propos soient traités par l&apos;IA pour rédiger ce compte rendu.</label>
          <button disabled={occupe || !consentement || notes.trim().length < 20} onClick={() => envoyer({ mode: "rediger", notes, consentement: true })} className="apix-btn inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Sparkles className="h-4 w-4" />{occupe ? "Rédaction…" : "Rédiger le compte rendu"}</button>
        </>
      )}
      {cr && (
        <>
          <label className="block text-sm font-medium">Résumé<textarea className={champ} rows={4} value={cr.resume} onChange={(e) => setCr({ ...cr, resume: e.target.value })} /></label>
          <label className="block text-sm font-medium">Décisions (une par ligne)<textarea className={champ} rows={3} value={cr.decisions.join("\n")} onChange={(e) => setCr({ ...cr, decisions: e.target.value.split("\n") })} /></label>
          <div className="text-sm font-medium">Actions
            {cr.actions.map((a, i) => (
              <div key={i} className="mt-1 grid gap-1 sm:grid-cols-[3fr_1fr_1fr_auto]">
                <input className="rounded border border-border bg-background px-2 py-1 text-sm font-normal" value={a.action} onChange={(e) => setCr({ ...cr, actions: cr.actions.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)) })} />
                <input className="rounded border border-border bg-background px-2 py-1 text-sm font-normal" value={a.responsable} placeholder="Qui" onChange={(e) => setCr({ ...cr, actions: cr.actions.map((x, j) => (j === i ? { ...x, responsable: e.target.value } : x)) })} />
                <input type="date" className="rounded border border-border bg-background px-2 py-1 text-sm font-normal" value={a.echeance} onChange={(e) => setCr({ ...cr, actions: cr.actions.map((x, j) => (j === i ? { ...x, echeance: e.target.value } : x)) })} />
                <button onClick={() => setCr({ ...cr, actions: cr.actions.filter((_, j) => j !== i) })} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </div>
            ))}
            <button onClick={() => setCr({ ...cr, actions: [...cr.actions, { action: "", responsable: "", echeance: "" }] })} className="mt-1 inline-flex items-center gap-1 text-sm font-normal text-primary"><Plus className="h-4 w-4" />Ajouter une action</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button disabled={occupe} onClick={() => envoyer({ mode: "enregistrer", ...cr, decisions: cr.decisions.filter((x) => x.trim()), actions: cr.actions.filter((x) => x.action.trim()) })} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Enregistrer</button>
            <button disabled={occupe} onClick={() => envoyer({ mode: "enregistrer", ...cr, decisions: cr.decisions.filter((x) => x.trim()), actions: cr.actions.filter((x) => x.action.trim()), valide: true })} className="apix-btn rounded-lg px-3 py-2 text-sm">Valider</button>
            {texte && <button onClick={() => copier(texte, "Compte rendu copié : collez-le dans votre e-mail ou la messagerie du client.")} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Copy className="h-4 w-4" />Copier pour le client</button>}
          </div>
        </>
      )}
    </div>
  );
}
