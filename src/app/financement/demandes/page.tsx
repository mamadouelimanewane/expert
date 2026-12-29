"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, SelecteurClient, Tuile, Vide, type ClientCourt, type Ton } from "@/components/financement/ui";
import { LIBELLE_STATUT_DEMANDE, STATUTS_DEMANDE, type StatutDemande } from "@/lib/financement/guichets";
import { toast } from "@/lib/toast";

// Suivi des demandes de financement déposées pour les clients (banques, garanties, fonds, affacturage) et de la levée de fonds.

type Demande = { id: string; clientId: string; client: string; nature: string; organisme: string; objet: string; montant: number; statut: StatutDemande; deposeeLe: string | null; decisionLe: string | null; montantAccorde: number | null; prochaineRelance: string | null; contact: string | null; notes: string | null; historique: { le: string; statut: string; note: string }[] | null };
type Reponse = { demandes: Demande[]; synthese: { enCours: number; montantEnCours: number; accordees: number; montantAccorde: number; tauxAccord: number | null; relancesDues: number }; clients: ClientCourt[] };

const NATURES: Record<string, string> = { BANQUE: "Banque", GARANTIE: "Garantie", LIGNE: "Ligne dédiée", FONDS_PROPRES: "Fonds propres", SUBVENTION: "Subvention", AFFACTURAGE: "Affacturage", CREDIT_BAIL: "Crédit-bail", AUTRE: "Autre" };
const TON: Record<StatutDemande, Ton> = { A_PREPARER: "gris", DEPOSEE: "bleu", EN_ETUDE: "bleu", COMPLEMENT: "ambre", ACCORDEE: "vert", REFUSEE: "rouge", ABANDONNEE: "gris" };
const iso = (d: string | null) => (d ? d.slice(0, 10) : "");

export default function DemandesPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [filtreClient, setFiltreClient] = useState("");
  const [levee, setLevee] = useState(false);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [nouvelle, setNouvelle] = useState<{ clientId: string; nature: string; organisme: string; objet: string; montant: string } | null>(null);

  const charger = useCallback(() => {
    const q = new URLSearchParams({ ...(filtreClient ? { clientId: filtreClient } : {}), ...(levee ? { nature: "FONDS_PROPRES" } : {}) });
    appel<Reponse>(`/api/financement/demandes?${q}`).then(setD).catch((e) => toast.error(e.message));
  }, [filtreClient, levee]);
  useEffect(() => { charger(); }, [charger]);

  const maj = async (id: string, corps: Record<string, unknown>) => {
    try { await appel(`/api/financement/demandes/${id}`, { method: "PUT", body: JSON.stringify(corps) }); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const supprimer = async (id: string) => {
    if (!confirm("Supprimer cette demande du suivi ? Son historique sera perdu.")) return;
    try { await appel(`/api/financement/demandes/${id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const creer = async () => {
    if (!nouvelle) return;
    try {
      await appel("/api/financement/demandes", { method: "POST", body: JSON.stringify({ clientId: nouvelle.clientId, nature: nouvelle.nature, organisme: nouvelle.organisme, objet: nouvelle.objet, montant: Number(nouvelle.montant.replace(/\s/g, "")) || 0 }) });
      setNouvelle(null); charger(); toast.success("Demande ajoutée.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Financement"
        titre={levee ? "Suivi de la levée de fonds" : "Suivi des demandes de financement"}
        description="Chaque demande déposée pour un client, de la préparation à la décision : organisme, montant, relances, réponses. Les changements de statut sont historisés. Les demandes « fonds propres » forment le suivi de la levée de fonds."
        actions={<>
          <Link href="/financement/guichets" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Trouver un guichet</Link>
          <button type="button" onClick={() => setNouvelle({ clientId: filtreClient, nature: levee ? "FONDS_PROPRES" : "BANQUE", organisme: "", objet: "", montant: "" })} className="apix-btn inline-flex items-center gap-1.5"><Plus className="h-4 w-4" /> Nouvelle demande</button>
        </>}
      />
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="w-full max-w-xs"><SelecteurClient clients={d?.clients ?? []} valeur={filtreClient} onChange={setFiltreClient} vide="Tous les dossiers" /></div>
        <div className="flex rounded-lg border border-border p-0.5 text-sm" role="tablist">
          <button type="button" role="tab" aria-selected={!levee} onClick={() => setLevee(false)} className={`rounded-md px-3 py-1.5 ${!levee ? "bg-primary text-primary-foreground" : ""}`}>Toutes les demandes</button>
          <button type="button" role="tab" aria-selected={levee} onClick={() => setLevee(true)} className={`rounded-md px-3 py-1.5 ${levee ? "bg-primary text-primary-foreground" : ""}`}>Levée de fonds</button>
        </div>
      </div>
      {nouvelle && (
        <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2"><SelecteurClient clients={d?.clients ?? []} valeur={nouvelle.clientId} onChange={(v) => setNouvelle({ ...nouvelle, clientId: v })} /></div>
          <label className="text-sm font-medium">Nature<select className={champ} value={nouvelle.nature} onChange={(e) => setNouvelle({ ...nouvelle, nature: e.target.value })}>{Object.entries(NATURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm font-medium">Organisme<input className={champ} value={nouvelle.organisme} onChange={(e) => setNouvelle({ ...nouvelle, organisme: e.target.value })} placeholder={nouvelle.nature === "FONDS_PROPRES" ? "Fonds, investisseur" : "Banque, fonds de garantie"} /></label>
          <label className="text-sm font-medium">Montant<input className={champ} inputMode="numeric" value={nouvelle.montant} onChange={(e) => setNouvelle({ ...nouvelle, montant: e.target.value })} /></label>
          <label className="text-sm font-medium md:col-span-2 lg:col-span-4">Objet<input className={champ} value={nouvelle.objet} onChange={(e) => setNouvelle({ ...nouvelle, objet: e.target.value })} placeholder="ex. Acquisition d'une ligne de production" /></label>
          <div className="flex items-end gap-2"><button type="button" className="apix-btn" onClick={creer} disabled={!nouvelle.clientId || !nouvelle.organisme}>Ajouter</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setNouvelle(null)}>Annuler</button></div>
        </div>
      )}
      {!d ? <LoadingState label="Chargement…" /> : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tuile libelle="En cours" valeur={d.synthese.enCours} aide={fcfa(d.synthese.montantEnCours)} />
            <Tuile libelle="Accordées" valeur={d.synthese.accordees} aide={fcfa(d.synthese.montantAccorde)} />
            <Tuile libelle="Taux d'accord" valeur={d.synthese.tauxAccord === null ? "—" : `${d.synthese.tauxAccord} %`} aide="Sur les demandes déjà tranchées." />
            <Tuile libelle="Relances dues" valeur={d.synthese.relancesDues} />
          </div>
          {d.demandes.length === 0 ? <Vide>Aucune demande suivie. Ajoutez-en une depuis « Où déposer ce dossier ? » ou avec « Nouvelle demande ».</Vide> : (
            <div className="apix-card overflow-x-auto p-0">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Dossier</th><th className="p-3">Organisme</th><th className="p-3 text-right">Montant</th><th className="p-3">Statut</th><th className="p-3">Déposée</th><th className="p-3">Relance</th><th className="p-3"></th></tr></thead>
                <tbody>
                  {d.demandes.map((x) => {
                    const relanceDue = x.prochaineRelance && new Date(x.prochaineRelance) <= new Date() && ["A_PREPARER", "DEPOSEE", "EN_ETUDE", "COMPLEMENT"].includes(x.statut);
                    return (
                      <Fragment key={x.id}>
                        <tr className="border-b border-border/60 align-top">
                          <td className="p-3"><button type="button" className="text-left font-medium hover:underline" onClick={() => setOuvert(ouvert === x.id ? null : x.id)}>{x.client}</button><span className="block text-xs text-muted-foreground">{NATURES[x.nature] ?? x.nature}{x.objet ? ` · ${x.objet}` : ""}</span></td>
                          <td className="p-3">{x.organisme}</td>
                          <td className="p-3 text-right tabular-nums">{fcfa(x.montant)}{x.statut === "ACCORDEE" && x.montantAccorde != null && <span className="block text-xs text-emerald-700">accordé : {fcfa(x.montantAccorde)}</span>}</td>
                          <td className="p-3"><select aria-label="Statut" className="rounded-md border border-border bg-background px-2 py-1 text-xs" value={x.statut} onChange={(e) => maj(x.id, { statut: e.target.value })}>{STATUTS_DEMANDE.map((s) => <option key={s} value={s}>{LIBELLE_STATUT_DEMANDE[s]}</option>)}</select><div className="mt-1"><Pastille ton={TON[x.statut]}>{LIBELLE_STATUT_DEMANDE[x.statut]}</Pastille></div></td>
                          <td className="whitespace-nowrap p-3 text-xs">{dateFr(x.deposeeLe)}</td>
                          <td className="p-3"><input type="date" aria-label="Prochaine relance" className={`rounded-md border px-2 py-1 text-xs ${relanceDue ? "border-rose-400 bg-rose-50 dark:bg-rose-900/20" : "border-border bg-background"}`} value={iso(x.prochaineRelance)} onChange={(e) => maj(x.id, { prochaineRelance: e.target.value || null })} /></td>
                          <td className="p-3 text-right"><button type="button" aria-label="Supprimer" onClick={() => supprimer(x.id)} className="text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td>
                        </tr>
                        {ouvert === x.id && (
                          <tr className="border-b border-border/60 bg-muted/30">
                            <td colSpan={7} className="p-4">
                              <div className="grid gap-3 md:grid-cols-3">
                                <label className="text-xs font-medium">Contact<input className={champ} defaultValue={x.contact ?? ""} onBlur={(e) => e.target.value !== (x.contact ?? "") && maj(x.id, { contact: e.target.value || null })} /></label>
                                <label className="text-xs font-medium">Montant accordé<input className={champ} inputMode="numeric" defaultValue={x.montantAccorde ?? ""} onBlur={(e) => maj(x.id, { montantAccorde: e.target.value ? Number(e.target.value.replace(/\s/g, "")) : null })} /></label>
                                <label className="text-xs font-medium">Ajouter une note à l&apos;historique<input className={champ} placeholder="ex. Pièces complémentaires envoyées" onKeyDown={(e) => { if (e.key === "Enter" && e.currentTarget.value.trim()) { maj(x.id, { noteHistorique: e.currentTarget.value.trim() }); e.currentTarget.value = ""; } }} /></label>
                                <label className="text-xs font-medium md:col-span-3">Notes<textarea className={champ} rows={2} defaultValue={x.notes ?? ""} onBlur={(e) => e.target.value !== (x.notes ?? "") && maj(x.id, { notes: e.target.value || null })} /></label>
                              </div>
                              {x.historique?.length ? <ol className="mt-3 space-y-1 text-xs text-muted-foreground">{[...x.historique].reverse().map((h, i) => <li key={i}>{new Date(h.le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} — {LIBELLE_STATUT_DEMANDE[h.statut as StatutDemande] ?? h.statut} : {h.note}</li>)}</ol> : null}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
