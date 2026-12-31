"use client";

import { useCallback, useEffect, useState } from "react";
import { CloudOff, RefreshCw, Trash2 } from "lucide-react";
import { disponible, enLigne, lireFile, memoriserProprietaire, proprietaireCourant, retirer, synchroniser, type ElementFile } from "@/lib/hors-ligne/file-attente";

/** État du réseau et saisies en attente ; synchronise seul au retour de la connexion. */
export function BandeauHorsLigne({ onSynchro }: { onSynchro?: () => void }) {
  const [enligne, setEnligne] = useState(true);
  const [file, setFile] = useState<ElementFile[]>([]);
  const [occupe, setOccupe] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const relire = useCallback(() => { if (disponible()) void lireFile().then(setFile).catch(() => setFile([])); }, []);
  const lancer = useCallback(async () => {
    setOccupe(true);
    try {
      const r = await synchroniser();
      if (r.envoyes || r.refuses) setMsg(`${r.envoyes} saisie(s) envoyée(s) en brouillon${r.refuses ? `, ${r.refuses} refusée(s) : voir le motif` : ""}.`);
      if (r.envoyes) onSynchro?.();
    } finally { setOccupe(false); relire(); }
  }, [onSynchro, relire]);

  useEffect(() => {
    const on = () => { setEnligne(true); void lancer(); };
    const off = () => setEnligne(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("c360-file-change", relire);
    const t = window.setTimeout(() => { setEnligne(enLigne()); void proprietaireCourant().then((p) => { memoriserProprietaire(p); relire(); if (enLigne()) void lancer(); }); }, 0);
    return () => { window.clearTimeout(t); window.removeEventListener("online", on); window.removeEventListener("offline", off); window.removeEventListener("c360-file-change", relire); };
  }, [lancer, relire]);

  if (enligne && !file.length && !msg) return null;
  return (
    <div className={`rounded-lg border px-3 py-2 text-sm ${enligne ? "border-sky-300 bg-sky-50 text-sky-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
      <div className="flex flex-wrap items-center gap-2">
        {!enligne && <><CloudOff className="h-4 w-4" /><span><b>Hors ligne.</b> Vos saisies sont gardées sur ce poste et partiront en brouillon au retour du réseau.</span></>}
        {file.length > 0 && <span>{file.length} saisie(s) en attente d&apos;envoi.</span>}
        {enligne && file.length > 0 && <button type="button" disabled={occupe} onClick={() => void lancer()} className="inline-flex items-center gap-1 underline disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" />Envoyer maintenant</button>}
        {msg && <span>{msg}</span>}
      </div>
      {file.some((f) => f.erreur) && (
        <ul className="mt-1 space-y-0.5 text-xs">
          {file.filter((f) => f.erreur).map((f) => <li key={f.id} className="flex items-center gap-2">« {f.libelle} » : {f.erreur} <button type="button" aria-label="Abandonner cette saisie" onClick={() => { if (window.confirm("Abandonner cette saisie gardée sur le poste ?")) void retirer(f.id).then(relire); }}><Trash2 className="h-3.5 w-3.5" /></button></li>)}
        </ul>
      )}
    </div>
  );
}
