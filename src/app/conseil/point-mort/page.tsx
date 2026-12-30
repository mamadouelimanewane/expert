"use client";

import { useEffect, useState } from "react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, fcfa, SelecteurClient, Tuile, type ClientCourt } from "@/components/financement/ui";
import { pointMort, simuler, volumeCompensateur, type ChargeClassee } from "@/lib/conseil/point-mort";
import { toast } from "@/lib/toast";

type Donnees = { client: string; exercice: number; chiffreAffaires: number; charges: ChargeClassee[] };

export default function PointMortPage() {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getUTCFullYear() - 1);
  const [d, setD] = useState<Donnees | null>(null);
  const [ca, setCa] = useState(0);
  const [charges, setCharges] = useState<ChargeClassee[]>([]);
  const [prix, setPrix] = useState(0);
  const [volume, setVolume] = useState(0);
  useEffect(() => { appel<{ clients: ClientCourt[] }>("/api/conseil/point-mort").then((r) => setClients(r.clients)).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { if (!clientId) return; setD(null); appel<Donnees>(`/api/conseil/point-mort?clientId=${clientId}&exercice=${exercice}`).then((r) => { setD(r); setCa(r.chiffreAffaires); setCharges(r.charges); }).catch((e) => toast.error(e.message)); }, [clientId, exercice]);
  const pm = pointMort({ chiffreAffaires: ca, charges });
  const sim = simuler(pm, prix, volume);
  const comp = prix < 0 ? volumeCompensateur(pm.tauxMarge, -prix) : null;

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Seuil de rentabilité et prix de vente" description="Marge sur coût variable, point mort, marge de sécurité et levier d'exploitation, à partir des comptes de l'exercice. Le classement variable / fixe proposé (achats, transports, sous-traitance variables) se corrige ligne par ligne. Simulez ensuite l'effet d'une variation de prix ou de volume." />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr]"><SelecteurClient clients={clients} valeur={clientId} onChange={setClientId} /><label className="block text-sm font-medium">Exercice<input type="number" className={champ} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label></div>
      {clientId && !d ? <LoadingState label="Chargement des comptes…" /> : d && (
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <div className="apix-card max-h-[36rem] space-y-2 overflow-y-auto p-4">
            <label className="block text-sm font-medium">Chiffre d&apos;affaires<input type="number" className={champ} value={ca} onChange={(e) => setCa(Number(e.target.value))} /></label>
            <p className="text-xs text-muted-foreground">Cochez les charges variables (proportionnelles à l&apos;activité).</p>
            {charges.map((c, i) => <label key={c.compte} className="flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2"><input type="checkbox" checked={c.variable} onChange={(e) => setCharges(charges.map((x, j) => (j === i ? { ...x, variable: e.target.checked } : x)))} /><span className="font-mono text-xs">{c.compte}</span></span><span className="tabular-nums">{fcfa(c.montant)}</span></label>)}
            {charges.length === 0 && <p className="text-sm text-muted-foreground">Aucune charge sur l&apos;exercice.</p>}
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Tuile libelle="Marge sur coût variable" valeur={fcfa(pm.margeSurCoutVariable)} aide={`${pm.tauxMarge} % du CA`} />
              <Tuile libelle="Charges fixes" valeur={fcfa(pm.chargesFixes)} />
              <Tuile libelle="Résultat d'exploitation simplifié" valeur={fcfa(pm.resultat)} />
              <Tuile libelle="Seuil de rentabilité" valeur={pm.seuil === null ? "Non atteignable" : fcfa(pm.seuil)} aide={pm.pointMortJours !== null ? `Atteint vers le ${pm.pointMortJours}e jour de l'année` : undefined} />
              <Tuile libelle="Marge de sécurité" valeur={pm.margeSecurite === null ? "—" : fcfa(pm.margeSecurite)} aide={pm.indiceSecurite !== null ? `${pm.indiceSecurite} % du CA` : undefined} />
              <Tuile libelle="Levier d'exploitation" valeur={pm.levier ?? "—"} aide="Variation du résultat pour 1 % de variation du CA" />
            </div>
            <div className="apix-card space-y-3 p-4">
              <p className="font-semibold">Simulation</p>
              <label className="block text-sm">Variation du prix de vente : {prix} %<input type="range" min={-30} max={30} value={prix} onChange={(e) => setPrix(Number(e.target.value))} className="w-full" /></label>
              <label className="block text-sm">Variation du volume : {volume} %<input type="range" min={-50} max={50} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-full" /></label>
              <div className="grid grid-cols-2 gap-3"><Tuile libelle="Chiffre d'affaires simulé" valeur={fcfa(sim.chiffreAffaires)} /><Tuile libelle="Résultat simulé" valeur={fcfa(sim.resultat)} aide={`${sim.resultat >= pm.resultat ? "+" : ""}${fcfa(sim.resultat - pm.resultat)}`} /></div>
              {comp !== null && <p className="text-sm">Pour compenser une baisse de prix de {-prix} %, le volume doit augmenter de <strong>{comp} %</strong> pour garder la même marge.</p>}
              {prix < 0 && comp === null && <p className="text-sm text-rose-700 dark:text-rose-300">Cette baisse de prix dépasse le taux de marge : chaque vente supplémentaire serait à perte.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
