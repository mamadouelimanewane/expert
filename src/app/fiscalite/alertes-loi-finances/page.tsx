"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, Check, ExternalLink, RotateCcw } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Tuile, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

// Alertes « loi de finances » par dossier : seules les mesures qui concernent le profil du client sont signalées.

type Mesure = { id: string; pays: string; texte: string; titre: string; resume: string; echeance?: string; action: string; sources: { libelle: string; url: string }[]; releveLe: string; ecran?: string; joursRestants: number | null; dossiers: number };
type Alerte = { mesureId: string; clientId: string; client: string; niveau: "CERTAIN" | "A_VERIFIER"; motif: string; suivi: { traite?: boolean; note?: string; le?: string } | null };
type Reponse = { mesures: Mesure[]; alertes: Alerte[]; dossiersAnalyses: number };

export default function AlertesLoiFinancesPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [pays, setPays] = useState("");
  const [afficherTraitees, setAfficherTraitees] = useState(false);
  const charger = useCallback(() => { appel<Reponse>("/api/fiscalite/alertes-lf").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const marquer = async (a: Alerte, traite: boolean) => {
    try {
      await appel("/api/fiscalite/alertes-lf", { method: "POST", body: JSON.stringify({ mesureId: a.mesureId, clientId: a.clientId, traite }) });
      setD((x) => x && { ...x, alertes: x.alertes.map((y) => (y.mesureId === a.mesureId && y.clientId === a.clientId ? { ...y, suivi: { traite, le: new Date().toISOString() } } : y)) });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  const mesures = useMemo(() => (d?.mesures ?? []).filter((m) => !pays || m.pays === pays).sort((a, b) => (a.joursRestants ?? 9999) - (b.joursRestants ?? 9999)), [d, pays]);
  const ouvertes = (d?.alertes ?? []).filter((a) => !a.suivi?.traite);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Fiscalité"
        titre="Alertes loi de finances par dossier"
        description="Chaque mesure nouvelle est croisée avec la fiche de vos clients (pays, régime particulier, secteur, forme juridique). Seuls les dossiers concernés sont signalés : « certain » quand la fiche remplit la condition, « à vérifier » quand ce n'est qu'un indice. Le texte officiel reste la référence."
        actions={<select className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={pays} onChange={(e) => setPays(e.target.value)} aria-label="Pays"><option value="">Tous les pays</option><option value="SN">Sénégal</option><option value="CI">Côte d&apos;Ivoire</option></select>}
      />
      {!d ? <LoadingState label="Analyse du portefeuille…" /> : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <Tuile libelle="Dossiers analysés" valeur={d.dossiersAnalyses} />
            <Tuile libelle="Alertes à traiter" valeur={ouvertes.length} />
            <Tuile libelle="Dont certaines" valeur={ouvertes.filter((a) => a.niveau === "CERTAIN").length} aide="La fiche du client remplit la condition." />
          </div>
          <label className="mb-4 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={afficherTraitees} onChange={(e) => setAfficherTraitees(e.target.checked)} /> Afficher aussi les alertes déjà traitées</label>
          <div className="space-y-4">
            {mesures.map((m) => {
              const alertes = d.alertes.filter((a) => a.mesureId === m.id && (afficherTraitees || !a.suivi?.traite));
              const urgent = m.joursRestants !== null && m.joursRestants >= 0 && m.joursRestants <= 30;
              return (
                <section key={m.id} className="apix-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 max-w-3xl">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Pastille ton="bleu">{m.pays === "SN" ? "Sénégal" : "Côte d'Ivoire"}</Pastille>
                        {m.echeance && <Pastille ton={urgent ? "rouge" : m.joursRestants !== null && m.joursRestants < 0 ? "gris" : "ambre"}>{m.joursRestants !== null && m.joursRestants < 0 ? `Échéance passée (${dateFr(m.echeance)})` : `Échéance le ${dateFr(m.echeance)}${m.joursRestants !== null ? ` — ${m.joursRestants} jour(s)` : ""}`}</Pastille>}
                      </div>
                      <h2 className="flex items-center gap-2 text-base font-semibold"><BellRing className="h-4 w-4 text-primary" /> {m.titre}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{m.resume}</p>
                      <p className="mt-2 text-sm"><span className="font-medium">À faire : </span>{m.action}</p>
                      <p className="mt-2 text-xs text-muted-foreground">{m.texte} · relevé le {dateFr(m.releveLe)} · {m.sources.map((s, i) => <a key={s.url} className="inline-flex items-center gap-0.5 hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{i ? ", " : ""}{s.libelle} <ExternalLink className="h-3 w-3" /></a>)}</p>
                    </div>
                    {m.ecran && <Link href={m.ecran} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm">Ouvrir l&apos;outil</Link>}
                  </div>
                  {alertes.length === 0 ? (
                    <p className="mt-4 text-sm text-muted-foreground">{m.dossiers ? "Toutes les alertes de cette mesure sont traitées." : "Aucun dossier concerné d'après les fiches clients."}</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[560px] text-sm">
                        <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Dossier</th><th className="py-2 pr-3">Niveau</th><th className="py-2 pr-3">Pourquoi</th><th className="py-2 text-right">Suivi</th></tr></thead>
                        <tbody>
                          {alertes.map((a) => (
                            <tr key={a.clientId} className="border-t border-border/60 align-top">
                              <td className="py-2 pr-3 font-medium"><Link className="hover:underline" href={`/clients/${a.clientId}`}>{a.client}</Link></td>
                              <td className="py-2 pr-3"><Pastille ton={a.niveau === "CERTAIN" ? "rouge" : "ambre"}>{a.niveau === "CERTAIN" ? "Certain" : "À vérifier"}</Pastille></td>
                              <td className="py-2 pr-3 text-xs text-muted-foreground">{a.motif}</td>
                              <td className="py-2 text-right">
                                {a.suivi?.traite
                                  ? <button type="button" onClick={() => marquer(a, false)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"><RotateCcw className="h-3 w-3" /> Traitée le {dateFr(a.suivi.le)} — rouvrir</button>
                                  : <button type="button" onClick={() => marquer(a, true)} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs"><Check className="h-3 w-3" /> Marquer traitée</button>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
            {mesures.length === 0 && <Vide>Aucune mesure pour ce pays.</Vide>}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">Le ciblage repose sur la fiche du client : renseignez le secteur, la forme juridique, le régime d&apos;imposition et le régime particulier (fiche juridique) pour des alertes précises.</p>
        </>
      )}
    </div>
  );
}
