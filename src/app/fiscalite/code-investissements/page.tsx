"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, SelecteurClient, Sources, Vide, type ClientCourt, type Ton } from "@/components/financement/ui";
import type { ReponsesCodeInvestissements, ResultatCodeInvestissements } from "@/lib/fiscalite/code-investissements-sn";
import { toast } from "@/lib/toast";

// Éligibilité d'un projet au Code des investissements du Sénégal (loi n° 2025-16) et préparation de la demande d'agrément.

type Reponse = { clients: ClientCourt[]; seuilMinimum: number | null; historique: { id: string; createdAt: string; resultat: ResultatCodeInvestissements; reponses: ReponsesCodeInvestissements }[]; pieces: { cle: string; libelle: string }[]; etapes: string[]; sources: { libelle: string; url: string }[] };
const VIDE: ReponsesCodeInvestissements = { montantProgramme: 0, activite: "", negoce: false, localisation: "", nature: "", emploisPrevus: 0, acquisitionsLocales: 0, importations: 0, engagementsSocialementResponsables: false, projetStrategique: false, investissementCommence: false, piecesDisponibles: [] };
const STATUT: Record<ResultatCodeInvestissements["statut"], [string, Ton]> = { A_DEPOSER: ["Demande à préparer", "vert"], A_EXAMINER: ["À examiner", "ambre"], PEU_PROBABLE: ["Éligibilité peu probable", "rouge"], INCOMPLET: ["Incomplet", "gris"] };
const GRAV: Record<string, Ton> = { INFO: "bleu", ATTENTION: "ambre", BLOQUANT: "rouge" };
const nombre = (s: string) => Number(s.replace(/\s/g, "")) || 0;

export default function CodeInvestissementsPage() {
  const [clientId, setClientId] = useState("");
  const [d, setD] = useState<Reponse | null>(null);
  const [r, setR] = useState<ReponsesCodeInvestissements>(VIDE);
  const [seuil, setSeuil] = useState("");
  const [resultat, setResultat] = useState<ResultatCodeInvestissements | null>(null);
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(() => {
    appel<Reponse>(`/api/fiscalite/code-investissements${clientId ? `?clientId=${clientId}` : ""}`).then((x) => {
      setD(x);
      setSeuil((s) => s || (x.seuilMinimum != null ? String(x.seuilMinimum) : ""));
      const dernier = x.historique[0];
      setR(dernier ? { ...VIDE, ...dernier.reponses } : VIDE);
      setResultat(dernier?.resultat ?? null);
    }).catch((e) => toast.error(e.message));
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const evaluer = async () => {
    setOccupe(true);
    try {
      const x = await appel<{ resultat: ResultatCodeInvestissements }>("/api/fiscalite/code-investissements", { method: "POST", body: JSON.stringify({ clientId, reponses: r, seuilMinimum: seuil.trim() ? nombre(seuil) : null }) });
      setResultat(x.resultat);
      if (x.resultat.statut !== "INCOMPLET") { toast.success("Évaluation enregistrée."); charger(); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };
  const ch = <K extends keyof ReponsesCodeInvestissements>(k: K, v: ReponsesCodeInvestissements[K]) => setR((x) => ({ ...x, [k]: v }));

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Fiscalité · Sénégal"
        titre="Code des investissements : éligibilité et agrément"
        description="Le nouveau Code (loi n° 2025-16 du 27 septembre 2025) suspend la TVA sur les acquisitions locales pendant la phase d'investissement et ouvre un crédit d'impôt en exploitation. Ce questionnaire rassemble les faits de la demande d'agrément et signale ce qui reste à vérifier dans le texte et ses décrets."
      />
      {!d ? <LoadingState label="Chargement…" /> : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            <div className="apix-card space-y-4 p-5">
              <SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} libelle="Dossier client (Sénégal)" />
              {d.clients.length === 0 && <p className="text-xs text-muted-foreground">Aucun client sénégalais dans le portefeuille.</p>}
              <label className="block text-sm font-medium">Seuil minimal d&apos;investissement vérifié par le cabinet (FCFA)
                <input className={champ} inputMode="numeric" value={seuil} onChange={(e) => setSeuil(e.target.value)} placeholder="À saisir après vérification dans le Journal officiel n° 7853" />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">Les comptes rendus de presse consultés citent des montants différents : le seuil n&apos;est donc pas pré-rempli. Il est repris d&apos;une évaluation à l&apos;autre.</span>
              </label>
            </div>
            <fieldset disabled={!clientId} className="apix-card grid gap-4 p-5 sm:grid-cols-2 disabled:opacity-60">
              <label className="text-sm font-medium sm:col-span-2">Activité du projet<input className={champ} value={r.activite} onChange={(e) => ch("activite", e.target.value)} placeholder="ex. Unité de transformation de mangues" /></label>
              <label className="text-sm font-medium">Montant du programme (FCFA)<input className={champ} inputMode="numeric" value={r.montantProgramme || ""} onChange={(e) => ch("montantProgramme", nombre(e.target.value))} /></label>
              <label className="text-sm font-medium">Emplois prévus<input className={champ} inputMode="numeric" value={r.emploisPrevus || ""} onChange={(e) => ch("emploisPrevus", nombre(e.target.value))} /></label>
              <label className="text-sm font-medium">Dont acquisitions locales (FCFA)<input className={champ} inputMode="numeric" value={r.acquisitionsLocales || ""} onChange={(e) => ch("acquisitionsLocales", nombre(e.target.value))} /></label>
              <label className="text-sm font-medium">Dont importations (FCFA)<input className={champ} inputMode="numeric" value={r.importations || ""} onChange={(e) => ch("importations", nombre(e.target.value))} /></label>
              <label className="text-sm font-medium">Localisation<select className={champ} value={r.localisation} onChange={(e) => ch("localisation", e.target.value as ReponsesCodeInvestissements["localisation"])}><option value="">—</option><option value="DAKAR">Dakar</option><option value="AUTRE_REGION">Autre région</option></select></label>
              <label className="text-sm font-medium">Nature<select className={champ} value={r.nature} onChange={(e) => ch("nature", e.target.value as ReponsesCodeInvestissements["nature"])}><option value="">—</option><option value="CREATION">Création</option><option value="EXTENSION">Extension</option><option value="RENOUVELLEMENT">Renouvellement</option></select></label>
              <div className="space-y-2 text-sm sm:col-span-2">
                {([["negoce", "Activité de négoce (revente en l'état)"], ["investissementCommence", "Investissement déjà commencé"], ["engagementsSocialementResponsables", "Engagements sociaux ou environnementaux (investissement socialement responsable)"], ["projetStrategique", "Projet présenté comme stratégique"]] as const).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={r[k]} onChange={(e) => ch(k, e.target.checked)} /> {l}</label>
                ))}
              </div>
              <div className="sm:col-span-2">
                <p className="mb-2 text-sm font-medium">Pièces déjà disponibles</p>
                <div className="grid gap-1 text-sm sm:grid-cols-2">
                  {d.pieces.map((p) => <label key={p.cle} className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={r.piecesDisponibles.includes(p.cle)} onChange={(e) => ch("piecesDisponibles", e.target.checked ? [...r.piecesDisponibles, p.cle] : r.piecesDisponibles.filter((x) => x !== p.cle))} /> {p.libelle}</label>)}
                </div>
              </div>
              <div className="sm:col-span-2"><button type="button" className="apix-btn" onClick={evaluer} disabled={occupe || !clientId}>{occupe ? "Évaluation…" : "Évaluer le projet"}</button></div>
            </fieldset>
          </div>
          <div className="space-y-4 lg:col-span-2">
            {!resultat ? <Vide>Le résultat s&apos;affichera ici après l&apos;évaluation.</Vide> : (
              <div className="apix-card space-y-3 p-5">
                <Pastille ton={STATUT[resultat.statut][1]}>{STATUT[resultat.statut][0]}</Pastille>
                <p className="text-sm">{resultat.synthese}</p>
                {resultat.regimes.length > 0 && <div><p className="text-xs font-semibold text-muted-foreground">Régimes à considérer</p><ul className="list-disc pl-5 text-sm">{resultat.regimes.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                {resultat.points.length > 0 && <ul className="space-y-2">{resultat.points.map((p) => <li key={p.texte} className="text-sm"><Pastille ton={GRAV[p.gravite]}>{p.gravite === "INFO" ? "Info" : p.gravite === "ATTENTION" ? "Attention" : "Bloquant"}</Pastille> <span className="ml-1">{p.texte}</span></li>)}</ul>}
                {resultat.avantagesSignales.length > 0 && <div><p className="text-xs font-semibold text-muted-foreground">Avantages à faire valoir</p><ul className="space-y-1 text-sm">{resultat.avantagesSignales.map((x) => <li key={x} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {x}</li>)}</ul></div>}
                {resultat.piecesManquantes.length > 0 && <div><p className="text-xs font-semibold text-muted-foreground">Pièces à réunir</p><ul className="list-disc pl-5 text-sm">{resultat.piecesManquantes.map((x) => <li key={x}>{x}</li>)}</ul></div>}
              </div>
            )}
            <div className="apix-card p-5">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><ClipboardList className="h-4 w-4" /> Étapes de l&apos;agrément</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm">{d.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
            </div>
            {d.historique.length > 1 && <div className="apix-card p-5 text-sm"><p className="mb-2 font-semibold">Évaluations précédentes</p><ul className="space-y-1">{d.historique.map((h) => <li key={h.id} className="flex justify-between gap-2"><span>{dateFr(h.createdAt)}</span><Pastille ton={STATUT[h.resultat.statut]?.[1] ?? "gris"}>{STATUT[h.resultat.statut]?.[0] ?? h.resultat.statut}</Pastille></li>)}</ul></div>}
          </div>
        </div>
      )}
      <Sources sources={d?.sources ?? []} />
    </div>
  );
}
