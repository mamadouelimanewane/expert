"use client";

import { useCallback, useEffect, useState } from "react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Sources, Tuile } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Cat = { cle: string; libelle: string; annees: number; base: string; anneesCabinet: number; nombre: number; echus: number; plusAncien: string | null };
type Reponse = { source: { libelle: string; url: string }; total: number; tronque: boolean; categories: Cat[]; echus: { id: string; nom: string; categorie: string; date: string; fin: string }[] };

export default function ArchivagePage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [durees, setDurees] = useState<Record<string, number>>({});
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/archivage").then((r) => { setD(r); setDurees(Object.fromEntries(r.categories.map((c) => [c.cle, c.anneesCabinet]))); }).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);
  const enregistrer = async () => { try { await appel("/api/secretariat/archivage", { method: "PUT", body: JSON.stringify(durees) }); toast.success("Politique de conservation enregistrée."); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Inventaire des documents…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conformité" titre="Archivage et durées de conservation" description="Combien de temps garder chaque document. La règle des dix ans pour les livres et pièces comptables vient de l'Acte uniforme relatif au droit comptable (à vérifier dans le texte) ; les autres durées sont la politique du cabinet, à confronter aux règles fiscales et sociales du pays. Rien n'est jamais supprimé automatiquement." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3"><Tuile libelle="Documents inventoriés" valeur={d.total.toLocaleString("fr-FR")} aide={d.tronque ? "Inventaire limité aux 20 000 plus anciens" : undefined} /><Tuile libelle="Arrivés en fin de conservation" valeur={d.categories.reduce((s, c) => s + c.echus, 0)} aide="À revoir avant toute destruction" /></div>
      <div className="apix-card mb-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Catégorie</th><th className="p-3">Fondement</th><th className="p-3">Durée (années)</th><th className="p-3 text-right">Documents</th><th className="p-3 text-right">Échus</th></tr></thead>
          <tbody className="divide-y divide-border">
            {d.categories.map((c) => (
              <tr key={c.cle}>
                <td className="p-3 font-medium">{c.libelle}</td><td className="p-3 text-xs text-muted-foreground">{c.base}</td>
                <td className="p-3"><input type="number" min={c.cle === "COMPTABLE" ? 10 : 1} max={100} className="w-20 rounded border border-border bg-background px-2 py-1" value={durees[c.cle] ?? c.anneesCabinet} onChange={(e) => setDurees({ ...durees, [c.cle]: Number(e.target.value) })} /></td>
                <td className="p-3 text-right tabular-nums">{c.nombre}</td><td className="p-3 text-right">{c.echus ? <Pastille ton="ambre">{c.echus}</Pastille> : "0"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end p-3"><button onClick={enregistrer} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer la politique</button></div>
      </div>
      {d.echus.length > 0 && (
        <div className="apix-card mb-6 p-4">
          <p className="mb-2 font-semibold">Documents arrivés en fin de conservation</p>
          <ul className="space-y-1 text-sm">{d.echus.slice(0, 50).map((x) => <li key={x.id} className="flex justify-between gap-2"><span className="truncate">{x.nom}</span><span className="shrink-0 text-muted-foreground">{dateFr(x.date)} · fin {dateFr(x.fin)}</span></li>)}</ul>
          <p className="mt-2 text-xs text-muted-foreground">Avant de détruire : vérifier l&apos;absence de contrôle, de litige ou de procédure en cours, et l&apos;accord du client.</p>
        </div>
      )}
      <Sources sources={[d.source]} />
    </div>
  );
}
