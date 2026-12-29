"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { appel, champ, dateFr, fcfa, Pastille, type Ton } from "@/components/financement/ui";
import type { RapportBic } from "@/lib/financement/bic";
import { toast } from "@/lib/toast";

// Rapport de solvabilité du BIC joint au dossier de crédit : consentement, demande par le client, saisie et analyse.

type Reponse = { rapport: RapportBic | null; dettesCompta: number | null; consentement: string; bic: { operateur: string; site: string; sources: { libelle: string; url: string }[] }; documents: { id: string; originalName: string }[] };
const NIVEAU: Record<string, [string, Ton]> = { FAVORABLE: ["Favorable", "vert"], A_EXPLIQUER: ["À expliquer", "ambre"], DEFAVORABLE: ["Défavorable", "rouge"] };
const auj = () => new Date().toISOString().slice(0, 10);

export function PanneauBic({ dossierId }: { dossierId: string }) {
  const [d, setD] = useState<Reponse | null>(null);
  const [signataire, setSignataire] = useState("");
  const [saisie, setSaisie] = useState({ encoursDeclare: "", nombreEtablissements: "", incidentsPaiement: "0", retards90Jours: "0", contentieux: false, erreursConstatees: "" });
  const charger = useCallback(() => { appel<Reponse>(`/api/conseil/credits/${dossierId}/bic`).then((x) => {
    setD(x);
    const s = x.rapport?.saisie;
    if (s) setSaisie({ encoursDeclare: String(s.encoursDeclare), nombreEtablissements: String(s.nombreEtablissements), incidentsPaiement: String(s.incidentsPaiement), retards90Jours: String(s.retards90Jours), contentieux: s.contentieux, erreursConstatees: s.erreursConstatees ?? "" });
  }).catch((e) => toast.error(e.message)); }, [dossierId]);
  useEffect(() => { charger(); }, [charger]);

  const maj = async (corps: Partial<RapportBic>) => {
    try { await appel(`/api/conseil/credits/${dossierId}/bic`, { method: "PUT", body: JSON.stringify(corps) }); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  if (!d) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  const r = d.rapport ?? {};
  const n = (v: string) => Number(v.replace(/\s/g, "")) || 0;

  return (
    <div className="space-y-4 text-sm">
      <ol className="space-y-4">
        <li>
          <p className="font-semibold">1. Consentement écrit du dirigeant</p>
          {r.consentement ? <p className="text-muted-foreground">Signé par {r.consentement.signataire} le {dateFr(r.consentement.le)}.</p> : (
            <>
              <p className="mt-1 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed">{d.consentement}</p>
              <div className="mt-2 flex flex-wrap gap-2"><input className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2" placeholder="Nom du signataire" value={signataire} onChange={(e) => setSignataire(e.target.value)} />
                <button type="button" className="apix-btn" disabled={!signataire.trim()} onClick={() => maj({ consentement: { le: auj(), signataire: signataire.trim() } })}>Consentement signé</button></div>
            </>
          )}
        </li>
        <li className={r.consentement ? "" : "opacity-50"}>
          <p className="font-semibold">2. Demande du rapport par le client</p>
          <p className="text-muted-foreground">Le client demande son rapport auprès de {d.bic.operateur} (<a className="inline-flex items-center gap-0.5 underline" href={d.bic.site} target="_blank" rel="noopener noreferrer">site du BIC <ExternalLink className="h-3 w-3" /></a>). Selon la BCEAO, l&apos;agent économique qui a consenti à la communication de ses données peut obtenir un rapport gratuit une fois par an.</p>
          {r.demandeeLe ? <p className="mt-1 text-muted-foreground">Demandé le {dateFr(r.demandeeLe)}.</p> : <button type="button" disabled={!r.consentement} className="mt-2 rounded-lg border border-border px-3 py-1.5" onClick={() => maj({ demandeeLe: auj() })}>Demande faite aujourd&apos;hui</button>}
        </li>
        <li className={r.consentement ? "" : "opacity-50"}>
          <p className="font-semibold">3. Rapport reçu : saisie et analyse</p>
          <div className="mt-2 grid gap-3 md:grid-cols-3">
            <label className="text-xs font-medium">Encours total déclaré (FCFA)<input className={champ} inputMode="numeric" value={saisie.encoursDeclare} onChange={(e) => setSaisie({ ...saisie, encoursDeclare: e.target.value })} /></label>
            <label className="text-xs font-medium">Établissements prêteurs<input className={champ} inputMode="numeric" value={saisie.nombreEtablissements} onChange={(e) => setSaisie({ ...saisie, nombreEtablissements: e.target.value })} /></label>
            <label className="text-xs font-medium">Incidents de paiement<input className={champ} inputMode="numeric" value={saisie.incidentsPaiement} onChange={(e) => setSaisie({ ...saisie, incidentsPaiement: e.target.value })} /></label>
            <label className="text-xs font-medium">Engagements en retard de plus de 90 jours<input className={champ} inputMode="numeric" value={saisie.retards90Jours} onChange={(e) => setSaisie({ ...saisie, retards90Jours: e.target.value })} /></label>
            <label className="text-xs font-medium">Pièce du rapport (documents du client)<select className={champ} value={r.documentId ?? ""} onChange={(e) => maj({ documentId: e.target.value || null })}><option value="">—</option>{d.documents.map((x) => <option key={x.id} value={x.id}>{x.originalName}</option>)}</select></label>
            <label className="flex items-end gap-2 pb-2 text-xs font-medium"><input type="checkbox" className="h-4 w-4" checked={saisie.contentieux} onChange={(e) => setSaisie({ ...saisie, contentieux: e.target.checked })} /> Engagement en contentieux</label>
            <label className="text-xs font-medium md:col-span-3">Erreurs relevées dans le rapport<input className={champ} value={saisie.erreursConstatees} onChange={(e) => setSaisie({ ...saisie, erreursConstatees: e.target.value })} placeholder="ex. prêt soldé en 2025 encore affiché" /></label>
          </div>
          <button type="button" disabled={!r.consentement || saisie.encoursDeclare === ""} className="apix-btn mt-3" onClick={() => maj({ saisie: { encoursDeclare: n(saisie.encoursDeclare), nombreEtablissements: n(saisie.nombreEtablissements), incidentsPaiement: n(saisie.incidentsPaiement), retards90Jours: n(saisie.retards90Jours), contentieux: saisie.contentieux, erreursConstatees: saisie.erreursConstatees || undefined } })}>Analyser le rapport</button>
        </li>
      </ol>
      {r.analyse && (
        <div className="rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2"><Pastille ton={NIVEAU[r.analyse.niveau][1]}>{NIVEAU[r.analyse.niveau][0]}</Pastille>
            <span className="text-xs text-muted-foreground">{r.dettesFinancieresCompta != null ? `Dettes financières comptabilisées : ${fcfa(r.dettesFinancieresCompta)}` : "Pas de comptabilité dans Cabinet 360 pour rapprocher l'encours."}</span></div>
          <ul className="mt-3 space-y-1">{r.analyse.points.map((p) => <li key={p.texte} className="flex gap-2"><span className={p.gravite === "BLOQUANT" ? "text-rose-600" : p.gravite === "ATTENTION" ? "text-amber-600" : "text-emerald-600"}>{p.gravite === "INFO" ? "✓" : "!"}</span>{p.texte}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
