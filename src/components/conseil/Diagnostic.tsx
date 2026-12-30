"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, ListPlus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, SelecteurClient, Tuile } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { useCollection } from "@/components/travail/collection";
import { AUDIT_SOCIAL, DIAGNOSTIC_GENERAL, rapportDiagnostic, scorer, type Reponse } from "@/lib/conseil/diagnostic";
import { toast } from "@/lib/toast";

type Diag = { type: string; reponses: Record<string, { reponse: Reponse; commentaire?: string }> | null; synthese: string | null; updatedAt: string };
const CHOIX: [Reponse, string][] = [["OUI", "Oui"], ["PARTIEL", "En partie"], ["NON", "Non"], ["NA", "Sans objet"]];

export function DiagnosticEcran({ type }: { type: "GENERAL" | "SOCIAL" }) {
  const domaines = type === "SOCIAL" ? AUDIT_SOCIAL : DIAGNOSTIC_GENERAL;
  const [clientId, setClientId] = useState("");
  const { d, creer, maj } = useCollection<Diag>("/api/conseil/diagnostics", { clientId, type });
  const diag = d?.elements[0];
  const [rep, setRep] = useState<Record<string, { reponse: Reponse; commentaire?: string }>>({});
  const [synthese, setSynthese] = useState("");
  const [rapport, setRapport] = useState<string | null>(null);
  useEffect(() => { setRep(diag?.reponses ?? {}); setSynthese(diag?.synthese ?? ""); setRapport(null); }, [diag]);
  const res = useMemo(() => scorer(domaines, rep), [domaines, rep]);
  const enregistrer = () => (diag ? maj(diag.id, { reponses: rep, synthese }, "Enregistré.") : creer({ clientId, type, reponses: rep, synthese }));
  const versPlan = async () => {
    if (!res.recommandations.length) return;
    try { await appel("/api/conseil/recommandations", { method: "POST", body: JSON.stringify(res.recommandations.map((r) => ({ clientId, source: type === "SOCIAL" ? "AUDIT_SOCIAL" : "DIAGNOSTIC", constat: r.constat.slice(0, 3000), recommandation: r.recommandation, priorite: r.priorite, origineId: diag?.id ?? null }))) }); toast.success(`${res.recommandations.length} action(s) ajoutée(s) au suivi des recommandations.`); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const titre = type === "SOCIAL" ? "Audit social et conformité RH" : "Diagnostic d'entreprise";

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre={titre} description={type === "SOCIAL" ? "Contrats, registres, paie, cotisations, santé et relations sociales : chaque réponse négative devient une recommandation priorisée. Les obligations précises (seuils d'effectif, durées des CDD) sont à vérifier dans le code du travail et la convention collective du pays. Pour le coût d'une embauche, voir Rémunération du dirigeant." : "Finance, organisation, commercial, conformité et système d'information : un questionnaire structuré, un score par domaine et un plan d'actions priorisé. C'est une porte d'entrée vers les missions récurrentes."} />
      <div className="apix-card mb-4 p-4"><SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} /></div>
      {clientId && (
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-4">
            {domaines.map((dom) => (
              <div key={dom.cle} className="apix-card p-4">
                <p className="mb-2 font-semibold">{dom.libelle}</p>
                {dom.questions.map((q) => (
                  <div key={q.cle} className="border-t border-border py-2 text-sm first:border-0">
                    <p>{q.texte} {q.critique && <Pastille ton="rouge">point clé</Pastille>}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">{CHOIX.map(([v, l]) => <button key={v} onClick={() => setRep({ ...rep, [q.cle]: { ...rep[q.cle], reponse: v } })} className={`rounded-full px-2.5 py-0.5 text-xs ${rep[q.cle]?.reponse === v ? (v === "NON" ? "bg-rose-600 text-white" : v === "PARTIEL" ? "bg-amber-500 text-white" : "bg-primary text-primary-foreground") : "bg-muted"}`}>{l}</button>)}
                      <input className="ml-2 min-w-40 flex-1 rounded border border-border bg-background px-2 py-0.5 text-xs" value={rep[q.cle]?.commentaire ?? ""} onChange={(e) => setRep({ ...rep, [q.cle]: { reponse: rep[q.cle]?.reponse ?? "NA", commentaire: e.target.value } })} placeholder="Précision" /></div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
            <Tuile libelle="Score global" valeur={res.global === null ? "—" : `${res.global} / 100`} aide={diag ? `Mis à jour le ${dateFr(diag.updatedAt)}` : "Non enregistré"} />
            <div className="apix-card space-y-1 p-4">{res.parDomaine.map((p) => <div key={p.cle} className="flex items-center justify-between text-sm"><span>{p.libelle}</span><Pastille ton={p.score === null ? "gris" : p.score >= 75 ? "vert" : p.score >= 50 ? "ambre" : "rouge"}>{p.score === null ? `${p.repondues}/${p.total}` : `${p.score}`}</Pastille></div>)}</div>
            <label className="block text-sm font-medium">Synthèse<textarea className={champ} rows={4} value={synthese} onChange={(e) => setSynthese(e.target.value)} /></label>
            <div className="flex flex-wrap gap-2">
              <button onClick={enregistrer} className="apix-btn rounded-lg px-3 py-2 text-sm">Enregistrer</button>
              <button disabled={!res.recommandations.length} onClick={versPlan} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><ListPlus className="h-4 w-4" />Créer le plan d&apos;actions ({res.recommandations.length})</button>
              <button onClick={() => setRapport(rapportDiagnostic({ titre, client: d.clients.find((c) => c.id === clientId)?.nom ?? "", cabinet: d.cabinet, resultat: res, synthese, date: new Date() }))} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Rapport</button>
            </div>
            {rapport && <><textarea className={`${champ} text-xs`} rows={14} value={rapport} onChange={(e) => setRapport(e.target.value)} /><button onClick={() => copier(rapport)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Copy className="h-4 w-4" />Copier</button></>}
          </div>
        </div>
      )}
    </div>
  );
}
