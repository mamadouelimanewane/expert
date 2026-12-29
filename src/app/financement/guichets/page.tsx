"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Plus, Search } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, SelecteurClient, Vide, type ClientCourt } from "@/components/financement/ui";
import { LIBELLE_BESOIN, LIBELLE_NATURE, type Besoin, type Guichet } from "@/lib/financement/guichets";
import { toast } from "@/lib/toast";

// « Où déposer ce dossier ? » : guichets à examiner selon le profil, chacun avec sa source et la date du relevé.

type Correspondance = { guichet: Guichet; score: number; raisons: string[] };
type Reponse = { pays: string; correspondances: Correspondance[]; clients: ClientCourt[] };
const PAYS = [["SN", "Sénégal"], ["CI", "Côte d'Ivoire"], ["BF", "Burkina Faso"], ["ML", "Mali"], ["BJ", "Bénin"], ["TG", "Togo"], ["NE", "Niger"], ["GW", "Guinée-Bissau"]];

export default function GuichetsPage() {
  const [clientId, setClientId] = useState("");
  const [pays, setPays] = useState("SN");
  const [besoins, setBesoins] = useState<Besoin[]>(["INVESTISSEMENT"]);
  const [femme, setFemme] = useState(false);
  const [startup, setStartup] = useState(false);
  const [montant, setMontant] = useState("");
  const [d, setD] = useState<Reponse | null>(null);
  const [charge, setCharge] = useState(true);

  const rechercher = useCallback(() => {
    setCharge(true);
    const q = new URLSearchParams({ pays, besoins: besoins.join(","), femme: femme ? "1" : "0", startup: startup ? "1" : "0", ...(clientId ? { clientId } : {}) });
    appel<Reponse>(`/api/financement/guichets?${q}`).then(setD).catch((e) => toast.error(e.message)).finally(() => setCharge(false));
  }, [pays, besoins, femme, startup, clientId]);
  useEffect(() => { rechercher(); }, [rechercher]);

  const choisirClient = (id: string) => {
    setClientId(id);
    const c = d?.clients.find((x) => x.id === id);
    if (c?.pays) setPays(c.pays);
  };
  const basculer = (b: Besoin) => setBesoins((x) => (x.includes(b) ? x.filter((y) => y !== b) : [...x, b]));

  const suivre = async (g: Guichet) => {
    if (!clientId) return toast.error("Choisissez d'abord le dossier client.");
    try {
      await appel("/api/financement/demandes", { method: "POST", body: JSON.stringify({ clientId, guichet: g.code, montant: Number(montant.replace(/\s/g, "")) || 0 }) });
      toast.success("Demande ajoutée au suivi des demandes.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Financement"
        titre="Où déposer ce dossier ?"
        description="Décrivez le besoin du client : Cabinet 360 propose les guichets à examiner (lignes de crédit dédiées, garanties, fonds propres, affacturage, accompagnement), du plus adapté au moins adapté. Chaque fiche cite sa source et la date du relevé ; les conditions se confirment auprès du guichet."
        actions={<Link href="/financement/demandes" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Suivi des demandes</Link>}
      />
      <div className="apix-card mb-6 grid gap-4 p-5 lg:grid-cols-3">
        <SelecteurClient clients={d?.clients ?? []} valeur={clientId} onChange={choisirClient} vide="Sans dossier (simulation)" />
        <label className="block text-sm font-medium">Pays<select className={champ} value={pays} onChange={(e) => setPays(e.target.value)}>{PAYS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
        <label className="block text-sm font-medium">Montant recherché (facultatif)<input className={champ} inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="ex. 25 000 000" /></label>
        <fieldset className="lg:col-span-3">
          <legend className="mb-2 text-sm font-medium">Besoin</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LIBELLE_BESOIN) as Besoin[]).map((b) => (
              <button key={b} type="button" onClick={() => basculer(b)} className={`rounded-full border px-3 py-1.5 text-sm ${besoins.includes(b) ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border"}`} aria-pressed={besoins.includes(b)}>{LIBELLE_BESOIN[b]}</button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-4 text-sm lg:col-span-3">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={femme} onChange={(e) => setFemme(e.target.checked)} /> Entreprise détenue ou dirigée par une femme</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={startup} onChange={(e) => setStartup(e.target.checked)} /> Start-up innovante</label>
        </div>
      </div>
      {charge && !d ? <LoadingState label="Recherche…" /> : !d || d.correspondances.length === 0 ? (
        <Vide>Aucun guichet du catalogue ne correspond à ce besoin dans ce pays. Élargissez le besoin, ou consultez la banque habituelle du client.</Vide>
      ) : (
        <>
          <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground"><Search className="h-4 w-4" /> {d.correspondances.length} guichet(s) à examiner{montant ? ` pour ${fcfa(Number(montant.replace(/\s/g, "")) || 0)}` : ""}.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {d.correspondances.map(({ guichet: g, raisons }, i) => (
              <article key={g.code} className="apix-card flex flex-col p-5">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground">{i + 1}.</span>
                  <Pastille ton="bleu">{LIBELLE_NATURE[g.nature]}</Pastille>
                  {g.pays.includes("REGION") && <Pastille>UEMOA</Pastille>}
                  {g.cible?.femmes && <Pastille ton="vert">Entrepreneuriat féminin</Pastille>}
                </div>
                <h2 className="font-semibold">{g.nom}</h2>
                <p className="text-xs text-muted-foreground">{g.organisme}</p>
                <p className="mt-2 text-sm">{g.resume}</p>
                <p className="mt-2 text-sm"><span className="font-medium">Comment y accéder : </span>{g.acces}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">{raisons.map((r) => <li key={r}>{r}</li>)}</ul>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                  <a href={g.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline">Source, relevée le {dateFr(g.releveLe)} <ExternalLink className="h-3 w-3" /></a>
                  <button type="button" onClick={() => suivre(g)} disabled={!clientId} title={clientId ? "" : "Choisissez un dossier client"} className="apix-btn inline-flex items-center gap-1 text-sm disabled:opacity-50"><Plus className="h-4 w-4" /> Suivre cette demande</button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
