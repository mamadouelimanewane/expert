"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "@/lib/toast";
import type { CompteRendu } from "@/lib/reunions/compte-rendu";

const enTexte = (c: CompteRendu) => {
  const liste = (t: string, l: string[]) => (l.length ? `\n${t}\n${l.map((x) => `• ${x}`).join("\n")}\n` : "");
  return `${c.resume}\n${liste("Décisions", c.decisions)}${liste("Actions", c.actions.map((a) => `${a.titre} — ${a.responsable === "CLIENT" ? "client" : "cabinet"}${a.echeance ? `, pour le ${a.echeance}` : ""}`))}${liste("Points de vigilance", c.pointsDeVigilance)}${liste("À demander au client", c.aDemanderAuClient)}`.trim();
};

/** Transforme la transcription ou les notes brutes en compte rendu, puis en tâches et demandes. */
export function CompteRenduIA({ meetingId, texte, avecClient, onTexte }: { meetingId: string; texte: string; avecClient: boolean; onTexte: (t: string) => void }) {
  const [cr, setCr] = useState<CompteRendu | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);

  const generer = async () => {
    setOccupe("ia");
    try {
      const r = await fetch(`/api/meetings/${meetingId}/compte-rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcription: texte }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      setCr(d.compteRendu); onTexte(enTexte(d.compteRendu));
      toast.success("Compte rendu rédigé : relisez-le avant d'enregistrer");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const enregistrer = async () => {
    if (!cr) return;
    setOccupe("save");
    try {
      const r = await fetch(`/api/meetings/${meetingId}/compte-rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ compteRendu: cr, enregistrer: true, creerTaches: true, creerDemandes: true }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success(`Enregistré — ${d.taches} tâche(s), ${d.demandes} demande(s) au client en brouillon`);
      setCr(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  return (
    <div className="mr-auto flex flex-wrap items-center gap-2">
      <button onClick={generer} disabled={!!occupe || texte.trim().length < 40} title="Collez la transcription ou vos notes, puis cliquez" className="flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-[#FFFFFF] disabled:opacity-50">
        {occupe === "ia" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Compte rendu IA
      </button>
      {cr && avecClient && (
        <button onClick={enregistrer} disabled={!!occupe} className="flex items-center gap-2 rounded-lg border border-purple-500 px-3 py-2 text-xs font-bold text-purple-300">
          {occupe === "save" && <Loader2 className="h-4 w-4 animate-spin" />}Créer tâches et demandes ({cr.actions.length + cr.aDemanderAuClient.length})
        </button>
      )}
      <span className="text-[10px] text-slate-500">Collez la transcription de la visio ou vos notes brutes.</span>
    </div>
  );
}
