"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Paperclip, Send } from "lucide-react";

type Demande = { id: string; titre: string | null; details: string; categorie: string | null; statut: string; echeance: string | null; reponseClient: string | null; motifRejet: string | null; nbFichiers: number };

const ETATS: Record<string, { libelle: string; couleur: string }> = {
  ENVOYEE: { libelle: "À fournir", couleur: "#B45309" },
  A_REVOIR: { libelle: "À compléter", couleur: "#B91C1C" },
  REPONSE_RECUE: { libelle: "Reçue, en cours de vérification", couleur: "#1D4ED8" },
  TRAITEE: { libelle: "Validée", couleur: "#047857" },
};
const dateFr = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "UTC" });

/** Onglet « Demandes » du portail : ce que le cabinet attend, et la réponse en un geste. */
export function DemandesPortail({ token, accent, onChange }: { token: string; accent: string; onChange?: (aFaire: number) => void }) {
  const [demandes, setDemandes] = useState<Demande[] | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);

  const charger = useCallback(() => {
    fetch(`/api/portal/demandes?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((d) => {
      const l: Demande[] = d.demandes ?? [];
      setDemandes(l);
      onChange?.(l.filter((x) => x.statut === "ENVOYEE" || x.statut === "A_REVOIR").length);
    }).catch(() => setDemandes([]));
  }, [token, onChange]);
  useEffect(() => { charger(); }, [charger]);

  if (!demandes) return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" style={{ color: accent }} /></div>;
  const aFaire = demandes.filter((d) => d.statut === "ENVOYEE" || d.statut === "A_REVOIR");
  const faites = demandes.filter((d) => d.statut === "REPONSE_RECUE" || d.statut === "TRAITEE");
  const avancement = demandes.length ? Math.round((faites.length / demandes.length) * 100) : 100;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
        <div className="flex items-center justify-between text-sm font-bold text-[#0F172A]">
          <span>Demandes du cabinet</span><span>{faites.length} / {demandes.length} fournies</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-[#F1F5F9]"><div className="h-2 rounded-full" style={{ width: `${avancement}%`, background: accent }} /></div>
        {demandes.length === 0 && <p className="mt-3 flex items-center gap-2 text-sm text-[#047857]"><CheckCircle2 className="h-4 w-4" />Aucune demande en cours.</p>}
      </div>

      {[...aFaire, ...faites].map((d) => {
        const etat = ETATS[d.statut] ?? ETATS.ENVOYEE;
        const enRetard = d.echeance && new Date(d.echeance) < new Date() && (d.statut === "ENVOYEE" || d.statut === "A_REVOIR");
        return (
          <div key={d.id} className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                {d.categorie && <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">{d.categorie}</p>}
                <p className="font-bold text-[#0F172A]">{d.titre ?? d.details}</p>
                {d.titre && <p className="text-sm text-[#475569]">{d.details}</p>}
              </div>
              <div className="text-right text-xs">
                <span className="rounded-full px-2 py-0.5 font-bold text-[#FFFFFF]" style={{ background: etat.couleur }}>{etat.libelle}</span>
                {d.echeance && <p className={`mt-1 flex items-center justify-end gap-1 ${enRetard ? "font-bold text-[#B91C1C]" : "text-[#64748B]"}`}><Clock className="h-3 w-3" />{enRetard ? "En retard — " : "Pour le "}{dateFr(d.echeance)}</p>}
              </div>
            </div>
            {d.statut === "A_REVOIR" && d.motifRejet && <p className="mt-2 flex items-start gap-2 rounded-lg bg-[#FEF2F2] p-2 text-sm text-[#991B1B]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{d.motifRejet}</p>}
            {d.nbFichiers > 0 && <p className="mt-2 text-xs text-[#64748B]"><Paperclip className="inline h-3 w-3" /> {d.nbFichiers} fichier(s) envoyé(s)</p>}
            {(d.statut === "ENVOYEE" || d.statut === "A_REVOIR") && (
              ouverte === d.id
                ? <Reponse token={token} demande={d} accent={accent} fini={() => { setOuverte(null); charger(); }} />
                : <button onClick={() => setOuverte(d.id)} className="mt-3 rounded-lg px-4 py-2 text-sm font-bold text-[#FFFFFF]" style={{ background: accent }}>Répondre</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Reponse({ token, demande, accent, fini }: { token: string; demande: Demande; accent: string; fini: () => void }) {
  const [texte, setTexte] = useState("");
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const envoyer = async () => {
    setEnvoi(true); setMessage(null);
    try {
      const fd = new FormData();
      fd.append("demandeId", demande.id);
      fd.append("texte", texte);
      fichiers.forEach((f) => fd.append("fichiers", f));
      const r = await fetch(`/api/portal/demandes?token=${encodeURIComponent(token)}`, { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Envoi impossible.");
      if (!d.conforme) { setMessage(`Bien reçu, mais : ${d.alertes.join(" ")}`); setTimeout(fini, 3500); } else fini();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Erreur"); } finally { setEnvoi(false); }
  };

  return (
    <div className="mt-3 space-y-2">
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={3} placeholder="Votre réponse (facultatif si vous joignez un document)" className="w-full rounded-lg border border-[#CBD5E1] p-2 text-sm text-[#0F172A]" />
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => input.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#334155]"><Paperclip className="h-4 w-4" />Joindre</button>
        <input ref={input} type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xls,.xlsx,.ods,.docx" onChange={(e) => setFichiers(Array.from(e.target.files ?? []).slice(0, 5))} />
        {fichiers.map((f) => <span key={f.name} className="rounded bg-[#F1F5F9] px-2 py-1 text-xs text-[#334155]">{f.name}</span>)}
        <button disabled={envoi} onClick={envoyer} className="ml-auto inline-flex items-center gap-1 rounded-lg px-4 py-2 text-sm font-bold text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Envoyer
        </button>
      </div>
      {message && <p className="text-sm text-[#B45309]">{message}</p>}
    </div>
  );
}
