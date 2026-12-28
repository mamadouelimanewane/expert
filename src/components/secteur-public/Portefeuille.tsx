"use client";
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";

type Entite = { id: string; nom: string; libelleType: string; regime: string; tutelle: string | null; scoreGouvernance: number; alertes: number; recosOuvertes: number; recosEnRetard: number; tauxEngagement: number | null; tauxRecouvrement: number | null };

// Vue d'ensemble des entités publiques suivies par le cabinet.
export function Portefeuille({ exercice, ouvrir }: { exercice: number; ouvrir: (id: string) => void }) {
  const [entites, setEntites] = useState<Entite[] | null>(null);
  useEffect(() => { json(`/api/secteur-public/portefeuille?exercice=${exercice}`).then((d) => setEntites(d.entites)).catch(() => setEntites([])); }, [exercice]);
  if (!entites) return <LoadingState />;
  if (!entites.length) return <p className="apix-card p-6 text-sm text-muted-foreground">Aucune entité publique pour l'instant. Choisissez un client ci-dessus et indiquez sa catégorie (établissement public, agence, société nationale ou société à participation publique majoritaire).</p>;
  const couleur = (s: number) => (s >= 80 ? "text-[#15803D]" : s >= 50 ? "text-[#B45309]" : "text-[#B91C1C]");
  return (
    <div className="apix-card overflow-x-auto p-5">
      <p className="mb-3 font-semibold">Entités publiques suivies · exercice {exercice}</p>
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Entité</th><th className="p-2">Catégorie</th><th className="p-2">Tutelle</th><th className="p-2">Comptabilité</th><th className="p-2 text-right">Gouvernance</th><th className="p-2 text-right">Recommandations ouvertes</th><th className="p-2 text-right">Crédits engagés</th><th className="p-2 text-right">Recettes recouvrées</th></tr></thead>
        <tbody>{entites.map((e) => (
          <tr key={e.id} onClick={() => ouvrir(e.id)} className="cursor-pointer border-b border-border hover:bg-muted/40">
            <td className="p-2 font-semibold">{e.nom}</td><td className="p-2">{e.libelleType}</td><td className="p-2">{e.tutelle ?? "—"}</td>
            <td className="p-2">{e.regime === "PUBLIC" ? "Publique (agent comptable)" : "SYSCOHADA"}</td>
            <td className={`p-2 text-right font-bold ${couleur(e.scoreGouvernance)}`}>{e.scoreGouvernance} %{e.alertes > 0 && <AlertTriangle size={13} className="ml-1 inline text-[#B45309]" />}</td>
            <td className="p-2 text-right">{e.recosOuvertes}{e.recosEnRetard > 0 && <span className="ml-1 text-xs font-semibold text-[#B91C1C]">({e.recosEnRetard} en retard)</span>}</td>
            <td className="p-2 text-right">{e.tauxEngagement === null ? "—" : `${e.tauxEngagement} %`}</td>
            <td className="p-2 text-right">{e.tauxRecouvrement === null ? "—" : `${e.tauxRecouvrement} %`}</td>
          </tr>))}</tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">Cliquez sur une entité pour ouvrir son dossier. La note de gouvernance reprend les points de la loi d'orientation n° 2022-08 renseignés dans l'onglet Gouvernance.</p>
    </div>
  );
}
