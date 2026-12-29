"use client";

import { useCallback, useEffect, useState } from "react";
import { FileUp, Paperclip, Sparkles } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Vide, type ClientCourt } from "@/components/financement/ui";
import { envoiFormulaire, LIBELLE_PRIORITE, TON_PRIORITE } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Courrier = { id: string; numero: number; sens: string; recuLe: string; expediteur: string; objet: string; type: string; clientId: string | null; client: string | null; resume: string | null; echeance: string | null; priorite: keyof typeof TON_PRIORITE; statut: string; assigneId: string | null; aFichier: boolean; analyseIA: { confiance?: string; montant?: number | null; rapprochement?: { raison: string } | null } | null };
type Reponse = { courriers: Courrier[]; clients: ClientCourt[]; membres: { id: string; nom: string }[]; types: { cle: string; libelle: string }[] };
const STATUTS = [["A_TRAITER", "À traiter"], ["EN_COURS", "En cours"], ["TRAITE", "Traité"], ["CLASSE", "Classé"]];

export default function CourrierPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [filtre, setFiltre] = useState("OUVERT");
  const [envoi, setEnvoi] = useState(false);
  const [fichier, setFichier] = useState<File | null>(null);
  const [texte, setTexte] = useState("");
  const [sens, setSens] = useState("ENTRANT");

  const charger = useCallback(() => { appel<Reponse>(`/api/secretariat/courrier${filtre ? `?statut=${filtre}` : ""}`).then(setD).catch((e) => toast.error(e.message)); }, [filtre]);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async (analyser: boolean) => {
    if (!fichier && !texte.trim()) return toast.error("Joignez le courrier scanné ou collez son texte.");
    setEnvoi(true);
    try {
      const f = new FormData();
      if (fichier) f.append("fichier", fichier);
      f.append("texte", texte); f.append("sens", sens); f.append("analyser", analyser ? "1" : "0");
      const r = await envoiFormulaire<{ message?: string; suggestion?: { nom: string } | null }>("/api/secretariat/courrier", f);
      toast.success(r.suggestion ? `Courrier enregistré, rattaché à ${r.suggestion.nom} : vérifiez.` : "Courrier enregistré.");
      if (r.message) toast.info(r.message);
      setFichier(null); setTexte(""); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setEnvoi(false); }
  };

  const maj = async (id: string, data: Record<string, unknown>) => {
    try { await appel(`/api/secretariat/courrier/${id}`, { method: "PUT", body: JSON.stringify(data) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Registre du courrier" description="Scannez ou photographiez le courrier reçu : l'IA en lit l'expéditeur, l'objet et l'échéance, propose le dossier client et la priorité. Vous vérifiez, affectez à un collaborateur et suivez le traitement. Chaque courrier reçoit un numéro d'ordre." />
      <div className="apix-card mb-6 grid gap-4 p-5 lg:grid-cols-[1fr_1fr_auto]">
        <label className="block text-sm font-medium">Courrier scanné (PDF ou photo)
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className={champ} onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block text-sm font-medium">…ou texte du courrier / de l&apos;e-mail
          <textarea className={`${champ} h-[42px] min-h-[42px]`} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Collez le texte" />
        </label>
        <div className="flex flex-col gap-2">
          <select className={champ} value={sens} onChange={(e) => setSens(e.target.value)}><option value="ENTRANT">Reçu</option><option value="SORTANT">Envoyé</option></select>
          <div className="flex gap-2">
            <button disabled={envoi} onClick={() => enregistrer(true)} className="apix-btn inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Sparkles className="h-4 w-4" />{envoi ? "Lecture…" : "Lire et enregistrer"}</button>
            <button disabled={envoi} onClick={() => enregistrer(false)} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm" title="Sans lecture par l'IA"><FileUp className="h-4 w-4" /></button>
          </div>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {[["OUVERT", "À traiter et en cours"], ["", "Tout"], ...STATUTS].map(([v, l]) => <button key={v} onClick={() => setFiltre(v)} className={`rounded-full px-3 py-1 ${filtre === v ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{l}</button>)}
      </div>
      {!d ? <LoadingState label="Chargement du registre…" /> : d.courriers.length === 0 ? <Vide>Aucun courrier dans cette vue.</Vide> : (
        <div className="space-y-3">
          {d.courriers.map((c) => (
            <div key={c.id} className="apix-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">N° {c.numero} · {c.sens === "SORTANT" ? "envoyé" : "reçu"} le {dateFr(c.recuLe)}{c.expediteur ? ` · ${c.expediteur}` : ""}</p>
                  <input className="mt-1 w-full bg-transparent font-semibold outline-none focus:underline" defaultValue={c.objet} onBlur={(e) => e.target.value !== c.objet && maj(c.id, { objet: e.target.value })} />
                  {c.resume && <p className="mt-1 text-sm text-muted-foreground">{c.resume}</p>}
                  {c.analyseIA?.rapprochement && <p className="mt-1 text-xs text-sky-700 dark:text-sky-300">Dossier proposé par l&apos;IA : {c.analyseIA.rapprochement.raison}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Pastille ton={TON_PRIORITE[c.priorite]}>{LIBELLE_PRIORITE[c.priorite]}</Pastille>
                  {c.echeance && <Pastille ton="bleu">Échéance {dateFr(c.echeance)}</Pastille>}
                  {c.aFichier && <a href={`/api/secretariat/courrier/${c.id}/fichier`} target="_blank" rel="noopener noreferrer" className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"><Paperclip className="h-3 w-3" />Pièce</a>}
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <select className={champ} value={c.type} onChange={(e) => maj(c.id, { type: e.target.value })}>{d.types.map((t) => <option key={t.cle} value={t.cle}>{t.libelle}</option>)}</select>
                <select className={champ} value={c.clientId ?? ""} onChange={(e) => maj(c.id, { clientId: e.target.value || null })}><option value="">Sans dossier</option>{d.clients.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
                <select className={champ} value={c.assigneId ?? ""} onChange={(e) => maj(c.id, { assigneId: e.target.value || null })}><option value="">Non affecté</option>{d.membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
                <input type="date" className={champ} value={c.echeance?.slice(0, 10) ?? ""} onChange={(e) => maj(c.id, { echeance: e.target.value || null })} />
                <select className={champ} value={c.statut} onChange={(e) => maj(c.id, { statut: e.target.value })}>{STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
