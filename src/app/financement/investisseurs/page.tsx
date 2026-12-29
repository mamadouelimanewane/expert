"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, FolderLock, Link2, Plus, ShieldOff } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, SelecteurClient, Vide, type ClientCourt, type Ton } from "@/components/financement/ui";
import { evaluerDiagnostic, LIBELLE_AXE, type AxeDiagnostic, type QuestionDiagnostic, type ReponseDiagnostic } from "@/lib/financement/pret-investisseur";
import { toast } from "@/lib/toast";

// Préparation aux investisseurs : diagnostic, salle de données partagée par lien, suivi de la levée.

type Resultat = { score: number; niveau: "PRET" | "A_CONSOLIDER" | "A_STRUCTURER"; axes: { axe: string; libelle: string; pct: number }[]; priorites: { cle: string; libelle: string; conseil: string }[]; repondues: number };
type Diag = { clients: ClientCourt[]; questions: QuestionDiagnostic[]; reponses?: Record<string, ReponseDiagnostic>; resultat?: Resultat; enregistreLe?: string | null; preRempli?: boolean };
type Lien = { id: string; destinataire: string; email: string | null; etat: "ACTIF" | "EXPIRE" | "REVOQUE"; expireLe: string; telechargement: boolean; derniereVisiteLe: string | null; journal: { le: string; action: string; documentId?: string }[] };
type Salle = { id: string; nom: string; documentIds: string[]; liens: Lien[] };
type Doc = { id: string; originalName: string; fileSize: number; createdAt: string };
const NIVEAU: Record<Resultat["niveau"], [string, Ton]> = { PRET: ["Prêt pour un investisseur", "vert"], A_CONSOLIDER: ["À consolider", "ambre"], A_STRUCTURER: ["À structurer", "rouge"] };
const ETAT_LIEN: Record<Lien["etat"], [string, Ton]> = { ACTIF: ["Actif", "vert"], EXPIRE: ["Expiré", "gris"], REVOQUE: ["Révoqué", "rouge"] };
const taille = (o: number) => (o > 1_048_576 ? `${(o / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);

export default function InvestisseursPage() {
  const [clientId, setClientId] = useState("");
  const [diag, setDiag] = useState<Diag | null>(null);
  const [reponses, setReponses] = useState<Record<string, ReponseDiagnostic>>({});
  const [salles, setSalles] = useState<Salle[] | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [nouvelleSalle, setNouvelleSalle] = useState<{ nom: string; documentIds: string[] } | null>(null);
  const [nouveauLien, setNouveauLien] = useState<{ salleId: string; destinataire: string; email: string; jours: number; telechargement: boolean } | null>(null);
  const [urlCree, setUrlCree] = useState<{ salleId: string; url: string } | null>(null);

  const chargerDiag = useCallback(() => {
    appel<Diag>(`/api/financement/investisseurs${clientId ? `?clientId=${clientId}` : ""}`).then((x) => { setDiag(x); setReponses(x.reponses ?? {}); }).catch((e) => toast.error(e.message));
  }, [clientId]);
  const chargerSalles = useCallback(() => {
    if (!clientId) { setSalles(null); return; }
    appel<{ salles: Salle[]; documents: Doc[] }>(`/api/financement/salles?clientId=${clientId}`).then((x) => { setSalles(x.salles); setDocs(x.documents); }).catch((e) => toast.error(e.message));
  }, [clientId]);
  useEffect(() => { chargerDiag(); chargerSalles(); setUrlCree(null); }, [chargerDiag, chargerSalles]);

  const parAxe = useMemo(() => {
    const m = new Map<AxeDiagnostic, QuestionDiagnostic[]>();
    for (const q of diag?.questions ?? []) { const l = m.get(q.axe); if (l) l.push(q); else m.set(q.axe, [q]); }
    return [...m.entries()];
  }, [diag]);

  const enregistrer = async () => {
    try { await appel("/api/financement/investisseurs", { method: "POST", body: JSON.stringify({ clientId, reponses }) }); toast.success("Diagnostic enregistré."); chargerDiag(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const creerSalle = async () => {
    if (!nouvelleSalle) return;
    try { await appel("/api/financement/salles", { method: "POST", body: JSON.stringify({ clientId, ...nouvelleSalle }) }); setNouvelleSalle(null); chargerSalles(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const majDocs = async (s: Salle, id: string, garder: boolean) => {
    const documentIds = garder ? [...s.documentIds, id] : s.documentIds.filter((x) => x !== id);
    try { await appel(`/api/financement/salles/${s.id}`, { method: "PUT", body: JSON.stringify({ documentIds }) }); chargerSalles(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const creerLien = async () => {
    if (!nouveauLien) return;
    const { salleId, ...corps } = nouveauLien;
    try {
      const r = await appel<{ url: string }>(`/api/financement/salles/${salleId}/liens`, { method: "POST", body: JSON.stringify(corps) });
      setUrlCree({ salleId, url: r.url }); setNouveauLien(null); chargerSalles();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const revoquer = async (salleId: string, lienId: string) => {
    if (!confirm("Révoquer ce lien ? Le destinataire n'aura plus accès à la salle.")) return;
    try { await appel(`/api/financement/salles/${salleId}/liens?lienId=${lienId}`, { method: "DELETE" }); chargerSalles(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const supprimerSalle = async (id: string) => {
    if (!confirm("Fermer cette salle ? Tous ses liens cesseront de fonctionner. Les documents restent dans le dossier du client.")) return;
    try { await appel(`/api/financement/salles/${id}`, { method: "DELETE" }); chargerSalles(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const nomDoc = (id: string) => docs.find((x) => x.id === id)?.originalName ?? "Document";

  // Score recalculé à chaque réponse, sans attendre l'enregistrement.
  const res = useMemo(() => (clientId && diag ? (evaluerDiagnostic(reponses) as Resultat) : null), [clientId, diag, reponses]);
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Financement"
        titre="Préparation aux investisseurs"
        description="Où en est l'entreprise face à ce qu'un fonds, une banque d'affaires ou la BRVM examinent (forme juridique, comptes, gouvernance, pilotage, conformité, projet) ; puis une salle de données pour partager les pièces par lien nominatif, et le suivi de la levée. Le score sert à prioriser le travail, ce n'est pas une notation."
        actions={<Link href="/financement/demandes" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Suivi de la levée</Link>}
      />
      <div className="mb-6 max-w-md"><SelecteurClient clients={diag?.clients ?? []} valeur={clientId} onChange={setClientId} /></div>
      {!diag ? <LoadingState label="Chargement…" /> : !clientId ? <Vide>Choisissez un dossier pour faire son diagnostic.</Vide> : (
        <>
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-3">
              {diag.preRempli && <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">Premier diagnostic : la forme juridique et le commissaire aux comptes sont repris de la fiche du client. Complétez le reste avec le dirigeant.</p>}
              {parAxe.map(([axe, qs]) => (
                <div key={axe} className="apix-card p-5">
                  <p className="mb-3 text-sm font-semibold">{LIBELLE_AXE[axe]}</p>
                  <ul className="space-y-3">{qs.map((q) => (
                    <li key={q.cle} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 flex-1">{q.libelle}</span>
                      <span className="flex shrink-0 overflow-hidden rounded-lg border border-border text-xs" role="radiogroup" aria-label={q.libelle}>
                        {(["OUI", "PARTIEL", "NON"] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={reponses[q.cle] === v} onClick={() => setReponses({ ...reponses, [q.cle]: v })} className={`px-2.5 py-1 ${reponses[q.cle] === v ? (v === "OUI" ? "bg-emerald-600 text-white" : v === "PARTIEL" ? "bg-amber-500 text-white" : "bg-rose-600 text-white") : ""}`}>{v === "OUI" ? "Oui" : v === "PARTIEL" ? "En partie" : "Non"}</button>)}
                      </span>
                    </li>
                  ))}</ul>
                </div>
              ))}
              <button type="button" className="apix-btn" onClick={enregistrer}>Enregistrer le diagnostic</button>
            </div>
            <div className="space-y-4 lg:col-span-2">
              {res && (
                <div className="apix-card p-5">
                  <p className="text-xs text-muted-foreground">Préparation{diag.enregistreLe ? ` (enregistrée le ${dateFr(diag.enregistreLe)})` : ""}</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">{res.score} / 100</p>
                  <div className="mt-1"><Pastille ton={NIVEAU[res.niveau][1]}>{NIVEAU[res.niveau][0]}</Pastille></div>
                  <ul className="mt-4 space-y-2">{res.axes.map((a) => <li key={a.axe} className="text-sm"><div className="flex justify-between"><span>{a.libelle}</span><span className="tabular-nums">{a.pct} %</span></div><div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${a.pct}%` }} /></div></li>)}</ul>
                  {res.priorites.length > 0 && <div className="mt-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">Priorités</p><ol className="list-decimal space-y-2 pl-5 text-sm">{res.priorites.map((p) => <li key={p.cle}><span className="font-medium">{p.libelle}</span><span className="block text-xs text-muted-foreground">{p.conseil}</span></li>)}</ol></div>}
                </div>
              )}
            </div>
          </div>

          <div className="mb-3 mt-10 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold"><FolderLock className="h-5 w-5 text-primary" /> Salles de données</h2>
            <button type="button" className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm" onClick={() => setNouvelleSalle({ nom: "Levée de fonds", documentIds: [] })}><Plus className="h-4 w-4" /> Nouvelle salle</button>
          </div>
          <p className="mb-4 text-sm text-muted-foreground">Chaque lien est nominatif, expire, peut être révoqué à tout moment, et chaque ouverture ou téléchargement est journalisé. Le lien n&apos;est affiché qu&apos;une fois, à sa création.</p>
          {nouvelleSalle && (
            <div className="apix-card mb-4 space-y-3 p-5">
              <label className="block text-sm font-medium">Nom de la salle<input className={champ} value={nouvelleSalle.nom} onChange={(e) => setNouvelleSalle({ ...nouvelleSalle, nom: e.target.value })} /></label>
              <p className="text-sm font-medium">Documents du dossier</p>
              {docs.length === 0 ? <p className="text-sm text-muted-foreground">Aucun document dans le dossier : déposez d&apos;abord les pièces dans les documents du client.</p> : (
                <div className="grid max-h-64 gap-1 overflow-y-auto text-sm sm:grid-cols-2">{docs.map((x) => <label key={x.id} className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={nouvelleSalle.documentIds.includes(x.id)} onChange={(e) => setNouvelleSalle({ ...nouvelleSalle, documentIds: e.target.checked ? [...nouvelleSalle.documentIds, x.id] : nouvelleSalle.documentIds.filter((y) => y !== x.id) })} /> <span className="min-w-0 break-words">{x.originalName} <span className="text-xs text-muted-foreground">({taille(x.fileSize)})</span></span></label>)}</div>
              )}
              <div className="flex gap-2"><button type="button" className="apix-btn" disabled={!nouvelleSalle.nom.trim()} onClick={creerSalle}>Créer la salle</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setNouvelleSalle(null)}>Annuler</button></div>
            </div>
          )}
          {!salles ? <LoadingState label="Chargement des salles…" /> : salles.length === 0 ? <Vide>Aucune salle de données pour ce dossier.</Vide> : salles.map((s) => (
            <section key={s.id} className="apix-card mb-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{s.nom}</h3><div className="flex gap-2"><button type="button" className="apix-btn inline-flex items-center gap-1 text-sm" onClick={() => setNouveauLien({ salleId: s.id, destinataire: "", email: "", jours: 30, telechargement: true })}><Link2 className="h-4 w-4" /> Partager</button><button type="button" className="rounded-lg border border-border px-3 py-1.5 text-sm" onClick={() => supprimerSalle(s.id)}>Fermer</button></div></div>
              <details className="mt-3 text-sm"><summary className="cursor-pointer text-muted-foreground">{s.documentIds.length} document(s) — modifier</summary>
                <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">{docs.map((x) => <label key={x.id} className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={s.documentIds.includes(x.id)} onChange={(e) => majDocs(s, x.id, e.target.checked)} /> <span className="min-w-0 break-words">{x.originalName}</span></label>)}</div>
              </details>
              {nouveauLien?.salleId === s.id && (
                <div className="mt-4 grid gap-3 rounded-lg bg-muted/40 p-4 md:grid-cols-4">
                  <label className="text-sm font-medium">Destinataire<input className={champ} value={nouveauLien.destinataire} onChange={(e) => setNouveauLien({ ...nouveauLien, destinataire: e.target.value })} placeholder="ex. Fonds Teranga — analyste" /></label>
                  <label className="text-sm font-medium">E-mail (facultatif)<input className={champ} type="email" value={nouveauLien.email} onChange={(e) => setNouveauLien({ ...nouveauLien, email: e.target.value })} /></label>
                  <label className="text-sm font-medium">Durée<select className={champ} value={nouveauLien.jours} onChange={(e) => setNouveauLien({ ...nouveauLien, jours: Number(e.target.value) })}>{[7, 14, 30, 60, 90].map((j) => <option key={j} value={j}>{j} jours</option>)}</select></label>
                  <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={nouveauLien.telechargement} onChange={(e) => setNouveauLien({ ...nouveauLien, telechargement: e.target.checked })} /> Autoriser le téléchargement</label>
                  <div className="flex gap-2 md:col-span-4"><button type="button" className="apix-btn" disabled={!nouveauLien.destinataire.trim()} onClick={creerLien}>Créer le lien</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setNouveauLien(null)}>Annuler</button></div>
                </div>
              )}
              {urlCree?.salleId === s.id && (
                <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50/60 p-3 text-sm dark:bg-emerald-900/10">
                  <p className="font-medium">Lien créé — copiez-le maintenant, il ne sera plus affiché.</p>
                  <div className="mt-2 flex gap-2"><input readOnly className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs" value={urlCree.url} onFocus={(e) => e.target.select()} /><button type="button" className="inline-flex items-center gap-1 rounded-md border border-border px-2 text-xs" onClick={() => navigator.clipboard.writeText(urlCree.url).then(() => toast.success("Lien copié."))}><Copy className="h-3 w-3" /> Copier</button></div>
                  <p className="mt-2 text-xs text-muted-foreground">Envoyez-le vous-même au destinataire, par le canal de votre choix.</p>
                </div>
              )}
              {s.liens.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Destinataire</th><th className="py-2 pr-3">État</th><th className="py-2 pr-3">Expire</th><th className="py-2 pr-3">Activité</th><th className="py-2"></th></tr></thead>
                    <tbody>{s.liens.map((l) => (
                      <tr key={l.id} className="border-t border-border/60 align-top">
                        <td className="py-2 pr-3">{l.destinataire}{l.email && <span className="block text-xs text-muted-foreground">{l.email}</span>}</td>
                        <td className="py-2 pr-3"><Pastille ton={ETAT_LIEN[l.etat][1]}>{ETAT_LIEN[l.etat][0]}</Pastille>{!l.telechargement && <span className="block text-xs text-muted-foreground">Consultation seule</span>}</td>
                        <td className="whitespace-nowrap py-2 pr-3 text-xs">{dateFr(l.expireLe)}</td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">{l.journal.length === 0 ? "Jamais ouvert" : <details><summary className="cursor-pointer">{l.journal.length} accès, dernier le {dateFr(l.derniereVisiteLe)}</summary><ul className="mt-1 space-y-0.5">{l.journal.map((j, i) => <li key={i}>{new Date(j.le).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} — {j.action === "TELECHARGEMENT" ? "téléchargement" : "consultation"}{j.documentId ? ` : ${nomDoc(j.documentId)}` : ""}</li>)}</ul></details>}</td>
                        <td className="py-2 text-right">{l.etat === "ACTIF" && <button type="button" className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline" onClick={() => revoquer(s.id, l.id)}><ShieldOff className="h-3 w-3" /> Révoquer</button>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
