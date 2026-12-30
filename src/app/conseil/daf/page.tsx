"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, fcfa, Pastille, SelecteurClient, Tuile, type ClientCourt } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Ligne = { cle: string; libelle: string; mois: number; reel: number; budget: number | null; n1: number | null; ecart: number | null; ecartPct: number | null; defavorable: boolean; aCommenter: boolean };
type Pack = { client: string; exercice: number; mois: number; periode: string; moisDisponibles: string[]; sansEcritures: boolean; sansBudget: boolean; lignes: Ligne[]; resultat: { reel: number; budget: number | null; n1: number | null }; indicateurs: { ebe: number; margeEbe: number | null; margeBrute: number | null; tresorerie: number; clients: number; fournisseurs: number; dso: number | null; dpo: number | null; poidsPersonnel: number | null }; aCommenter: string[]; commentaires: Record<string, string>; statut: string; publieLe: string | null };
const moisFr = (p: string) => new Date(`${p}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

export default function DafPage() {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getUTCFullYear());
  const [mois, setMois] = useState(Math.max(1, new Date().getUTCMonth()));
  const [p, setP] = useState<Pack | null>(null);
  const [com, setCom] = useState<Record<string, string>>({});
  useEffect(() => { appel<{ clients: ClientCourt[] }>("/api/conseil/daf").then((r) => setClients(r.clients)).catch((e) => toast.error(e.message)); }, []);
  const charger = useCallback(() => { if (!clientId) return; setP(null); appel<Pack>(`/api/conseil/daf?clientId=${clientId}&exercice=${exercice}&mois=${mois}`).then((r) => { setP(r); setCom(r.commentaires ?? {}); }).catch((e) => toast.error(e.message)); }, [clientId, exercice, mois]);
  useEffect(() => { charger(); }, [charger]);
  const enregistrer = async (statut: string) => { try { await appel("/api/conseil/daf", { method: "PUT", body: JSON.stringify({ clientId, exercice, mois, commentaires: com, statut }) }); toast.success(statut === "PUBLIE" ? "Pack marqué comme remis au dirigeant." : "Commentaires enregistrés."); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const manquants = p ? p.aCommenter.filter((k) => !com[k]?.trim()) : [];

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Direction financière à temps partagé" description="Le pack mensuel du dirigeant : compte de résultat de gestion cumulé à fin de mois, comparé au budget et à l'année précédente, indicateurs clés et commentaire de chaque écart défavorable significatif. Le budget se saisit dans le module comptable (onglet Analytique / Budget)." actions={p && <button onClick={() => window.print()} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm print:hidden"><Printer className="h-4 w-4" />Imprimer</button>} />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr_1fr] print:hidden">
        <SelecteurClient clients={clients} valeur={clientId} onChange={setClientId} />
        <label className="block text-sm font-medium">Exercice<input type="number" className={champ} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        <label className="block text-sm font-medium">Mois de l&apos;exercice<select className={champ} value={mois} onChange={(e) => setMois(Number(e.target.value))}>{(p?.moisDisponibles ?? Array.from({ length: 12 }, (_, i) => `${exercice}-${String(i + 1).padStart(2, "0")}`)).map((m, i) => <option key={m} value={i + 1}>{moisFr(m)}</option>)}</select></label>
      </div>
      {!clientId ? <p className="text-sm text-muted-foreground">Choisissez un dossier.</p> : !p ? <LoadingState label="Préparation du pack…" /> : (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">{p.client} — situation à fin {moisFr(p.periode)} {p.statut === "PUBLIE" && <Pastille ton="vert">remis au dirigeant</Pastille>}</h2>
          {p.sansEcritures && <p className="text-sm text-amber-700 dark:text-amber-300">Aucune écriture validée sur la période.</p>}
          {p.sansBudget && <p className="text-sm text-muted-foreground">Aucun budget saisi pour cet exercice : les colonnes budget et écart sont vides.</p>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tuile libelle="Résultat cumulé" valeur={fcfa(p.resultat.reel)} aide={p.resultat.budget !== null ? `Budget ${fcfa(p.resultat.budget)}` : undefined} />
            <Tuile libelle="Excédent brut d'exploitation" valeur={fcfa(p.indicateurs.ebe)} aide={p.indicateurs.margeEbe !== null ? `${p.indicateurs.margeEbe} % du CA` : undefined} />
            <Tuile libelle="Trésorerie nette" valeur={fcfa(p.indicateurs.tresorerie)} />
            <Tuile libelle="Délais clients / fournisseurs" valeur={`${p.indicateurs.dso ?? "—"} j / ${p.indicateurs.dpo ?? "—"} j`} aide={p.indicateurs.poidsPersonnel !== null ? `Personnel : ${p.indicateurs.poidsPersonnel} % du CA` : undefined} />
          </div>
          <div className="apix-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Rubrique</th><th className="p-2 text-right">Mois</th><th className="p-2 text-right">Cumul réel</th><th className="p-2 text-right">Budget</th><th className="p-2 text-right">Écart</th><th className="p-2 text-right">N-1</th><th className="p-2">Commentaire</th></tr></thead>
              <tbody className="divide-y divide-border">
                {p.lignes.map((l) => (
                  <tr key={l.cle} className={l.aCommenter ? "bg-rose-50/50 dark:bg-rose-900/10" : ""}>
                    <td className="p-2">{l.libelle}</td><td className="p-2 text-right tabular-nums">{fcfa(l.mois)}</td><td className="p-2 text-right tabular-nums">{fcfa(l.reel)}</td><td className="p-2 text-right tabular-nums">{l.budget === null ? "—" : fcfa(l.budget)}</td>
                    <td className="p-2 text-right">{l.ecart === null ? "—" : <Pastille ton={l.defavorable ? "rouge" : "vert"}>{fcfa(l.ecart)}{l.ecartPct !== null ? ` (${l.ecartPct} %)` : ""}</Pastille>}</td>
                    <td className="p-2 text-right tabular-nums">{l.n1 === null ? "—" : fcfa(l.n1)}</td>
                    <td className="p-2"><input className="w-full min-w-48 rounded border border-border bg-background px-2 py-1 text-xs print:border-0" value={com[l.cle] ?? ""} onChange={(e) => setCom({ ...com, [l.cle]: e.target.value })} placeholder={l.aCommenter ? "Écart à expliquer" : ""} /></td>
                  </tr>
                ))}
                <tr className="font-semibold"><td className="p-2">Résultat</td><td /><td className="p-2 text-right tabular-nums">{fcfa(p.resultat.reel)}</td><td className="p-2 text-right tabular-nums">{p.resultat.budget === null ? "—" : fcfa(p.resultat.budget)}</td><td className="p-2 text-right tabular-nums">{p.resultat.budget === null ? "—" : fcfa(p.resultat.reel - p.resultat.budget)}</td><td className="p-2 text-right tabular-nums">{p.resultat.n1 === null ? "—" : fcfa(p.resultat.n1)}</td><td /></tr>
              </tbody>
            </table>
          </div>
          <label className="block text-sm font-medium">Message au dirigeant<textarea className={champ} rows={4} value={com.SYNTHESE ?? ""} onChange={(e) => setCom({ ...com, SYNTHESE: e.target.value })} placeholder="Faits marquants du mois, points d'attention, décisions à prendre" /></label>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button onClick={() => enregistrer(p.statut)} className="apix-btn-secondary rounded-lg px-4 py-2 text-sm">Enregistrer</button>
            <button disabled={manquants.length > 0} onClick={() => enregistrer("PUBLIE")} className="apix-btn rounded-lg px-4 py-2 text-sm">Marquer comme remis au dirigeant</button>
            {manquants.length > 0 && <span className="text-xs text-amber-700 dark:text-amber-300">{manquants.length} écart(s) défavorable(s) à commenter d&apos;abord.</span>}
          </div>
        </div>
      )}
    </div>
  );
}
