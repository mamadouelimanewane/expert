"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Send, Sparkles } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, Vide, champ } from "@/components/financement/ui";
import { dateHeureFr } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Question = { canalId: string; canal: string; client: string | null; auteur: string; contenu: string; recuLe: string };
type Reponse = { ia: boolean; questions: Question[] };

export default function QuestionsPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [brouillons, setBrouillons] = useState<Record<string, string>>({});
  const [occupe, setOccupe] = useState<string | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/questions").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const proposer = async (canalId: string) => {
    setOccupe(canalId);
    try { const r = await appel<{ brouillon: string }>("/api/secretariat/questions", { method: "POST", body: JSON.stringify({ action: "proposer", canalId }) }); setBrouillons((b) => ({ ...b, [canalId]: r.brouillon })); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };
  const envoyer = async (canalId: string) => {
    const contenu = (brouillons[canalId] ?? "").trim();
    if (!contenu) return toast.error("Rédigez la réponse.");
    if (!window.confirm("Envoyer cette réponse au client dans sa messagerie ?")) return;
    setOccupe(canalId);
    try { await appel("/api/secretariat/questions", { method: "POST", body: JSON.stringify({ action: "envoyer", canalId, contenu }) }); toast.success("Réponse envoyée."); setBrouillons((b) => { const n = { ...b }; delete n[canalId]; return n; }); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  if (!d) return <div className="mx-auto max-w-5xl p-6"><LoadingState label="Recherche des questions sans réponse…" /></div>;
  return (
    <div className="mx-auto max-w-5xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Questions des clients" description="Les conversations où le client attend une réponse. L'IA prépare une réponse à partir du dossier (échéances, pièces, factures) ; vous la relisez, la corrigez et l'envoyez vous-même. Si l'information manque, elle le dit au lieu d'inventer." actions={<Link href="/messagerie" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Messagerie</Link>} />
      {!d.ia && <p className="mb-4 text-sm text-amber-700 dark:text-amber-300">L&apos;assistant IA n&apos;est pas configuré : vous pouvez répondre directement.</p>}
      {d.questions.length === 0 ? <Vide>Aucune question en attente de réponse.</Vide> : (
        <div className="space-y-3">
          {d.questions.map((q) => (
            <div key={q.canalId} className="apix-card p-4">
              <p className="text-xs text-muted-foreground">{q.client ?? q.canal} · {q.auteur} · {dateHeureFr(q.recuLe)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{q.contenu}</p>
              <textarea className={`${champ} mt-3`} rows={4} value={brouillons[q.canalId] ?? ""} onChange={(e) => setBrouillons((b) => ({ ...b, [q.canalId]: e.target.value }))} placeholder="Votre réponse" />
              <div className="mt-2 flex flex-wrap gap-2">
                {d.ia && <button disabled={occupe === q.canalId} onClick={() => proposer(q.canalId)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Sparkles className="h-4 w-4" />{occupe === q.canalId ? "…" : "Préparer une réponse"}</button>}
                <button disabled={occupe === q.canalId || !(brouillons[q.canalId] ?? "").trim()} onClick={() => envoyer(q.canalId)} className="apix-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Send className="h-4 w-4" />Envoyer</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
