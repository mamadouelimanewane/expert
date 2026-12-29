"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, SelecteurClient, Tuile, Vide, type ClientCourt } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Forfait = { id: string; client: string; clientId: string; libelle: string; montantHT: number; tauxTVA: number; frequence: string; prochaineDate: string; revalorisationPct: number | null; actif: boolean; du: boolean; origine: string };
type Reponse = { forfaits: Forfait[]; clients: ClientCourt[]; annuelHT: number };
const FREQ: Record<string, string> = { MENSUEL: "Mensuel", TRIMESTRIEL: "Trimestriel", ANNUEL: "Annuel" };
const auPremier = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10); };

export default function ForfaitsPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [f, setF] = useState({ clientId: "", libelle: "Tenue comptable et déclarations", montantHT: "", tauxTVA: "18", frequence: "MENSUEL", prochaineDate: auPremier(), revalorisationPct: "" });
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/forfaits").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const ajouter = async () => {
    const montant = Number(f.montantHT.replace(/\s/g, ""));
    if (!f.clientId || !montant) return toast.error("Choisissez le client et le montant hors taxes.");
    try {
      await appel("/api/secretariat/forfaits", { method: "POST", body: JSON.stringify({ ...f, montantHT: montant, tauxTVA: Number(f.tauxTVA), revalorisationPct: f.revalorisationPct ? Number(f.revalorisationPct) : null }) });
      toast.success("Forfait enregistré."); setF({ ...f, clientId: "", montantHT: "" }); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const maj = async (id: string, data: object) => { try { await appel(`/api/secretariat/forfaits/${id}`, { method: "PUT", body: JSON.stringify(data) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const generer = async () => {
    setOccupe(true);
    try { const r = await appel<{ factures: number }>("/api/secretariat/forfaits/generer", { method: "POST", body: "{}" }); toast.success(r.factures ? `${r.factures} facture(s) créée(s) en brouillon : à relire avant envoi.` : "Aucune facture à créer."); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const dus = d.forfaits.filter((x) => x.du).length;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Forfaits d'honoraires" description="Enregistrez une fois le forfait de chaque client : à chaque échéance, Cabinet 360 prépare la facture en brouillon. Vous la relisez et l'émettez ; rien n'est envoyé au client automatiquement. Les forfaits nés d'une proposition acceptée figurent aussi ici. Les impayés se suivent dans le recouvrement."
        actions={<><Link href="/billing/recouvrement" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Recouvrement</Link><button disabled={occupe || !dus} onClick={generer} className="apix-btn rounded-lg px-3 py-2 text-sm">Préparer les factures dues ({dus})</button></>} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3"><Tuile libelle="Forfaits actifs" valeur={d.forfaits.filter((x) => x.actif).length} /><Tuile libelle="Honoraires annuels HT" valeur={fcfa(d.annuelHT)} /><Tuile libelle="Échéances atteintes" valeur={dus} aide="Facturées en brouillon au prochain passage quotidien" /></div>
      <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-4">
        <SelecteurClient clients={d.clients} valeur={f.clientId} onChange={(clientId) => setF({ ...f, clientId })} />
        <label className="block text-sm font-medium md:col-span-2">Libellé<input className={champ} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
        <label className="block text-sm font-medium">Montant HT (FCFA)<input className={champ} inputMode="numeric" value={f.montantHT} onChange={(e) => setF({ ...f, montantHT: e.target.value })} /></label>
        <label className="block text-sm font-medium">Périodicité<select className={champ} value={f.frequence} onChange={(e) => setF({ ...f, frequence: e.target.value })}>{Object.entries(FREQ).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block text-sm font-medium">Première échéance<input type="date" className={champ} value={f.prochaineDate} onChange={(e) => setF({ ...f, prochaineDate: e.target.value })} /></label>
        <label className="block text-sm font-medium">TVA (%)<input className={champ} inputMode="decimal" value={f.tauxTVA} onChange={(e) => setF({ ...f, tauxTVA: e.target.value })} /></label>
        <label className="block text-sm font-medium">Révision annuelle (%)<input className={champ} inputMode="decimal" value={f.revalorisationPct} placeholder="facultatif" onChange={(e) => setF({ ...f, revalorisationPct: e.target.value })} /></label>
        <div className="md:col-span-4 flex justify-end"><button onClick={ajouter} className="apix-btn rounded-lg px-4 py-2 text-sm">Ajouter le forfait</button></div>
      </div>
      {d.forfaits.length === 0 ? <Vide>Aucun forfait enregistré.</Vide> : (
        <div className="apix-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Client</th><th className="p-3">Libellé</th><th className="p-3 text-right">HT</th><th className="p-3">Périodicité</th><th className="p-3">Prochaine échéance</th><th className="p-3">Actif</th></tr></thead>
            <tbody className="divide-y divide-border">
              {d.forfaits.map((x) => (
                <tr key={x.id} className={x.actif ? "" : "opacity-50"}>
                  <td className="p-3">{x.client}{x.origine === "PROPOSITION" && <span className="ml-1"><Pastille ton="bleu">Proposition</Pastille></span>}</td>
                  <td className="p-3">{x.libelle}</td>
                  <td className="p-3 text-right">{fcfa(x.montantHT)}</td>
                  <td className="p-3">{FREQ[x.frequence] ?? x.frequence}{x.revalorisationPct ? ` (+${x.revalorisationPct} %/an)` : ""}</td>
                  <td className="p-3">{dateFr(x.prochaineDate)} {x.du && <Pastille ton="ambre">à facturer</Pastille>}</td>
                  <td className="p-3"><input type="checkbox" checked={x.actif} onChange={(e) => maj(x.id, { actif: e.target.checked })} aria-label="Forfait actif" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
