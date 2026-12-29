"use client";

import { useCallback, useEffect, useState } from "react";
import { FileCheck2, Upload } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, Tuile, Vide } from "@/components/financement/ui";
import { envoiFormulaire } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Ligne = { id: string; type: string; period: string; status: string; dueDate: string; submittedDate: string | null; amount: number | null; reference: string | null; client: string; etat: "EN_RETARD" | "A_FAIRE" | "SANS_ACCUSE" | "PROUVE"; accuse: { nom?: string; empreinte?: string; ajouteLe?: string } | null };
type Reponse = { lignes: Ligne[]; synthese: { enRetard: number; aFaire: number; sansAccuse: number; prouves: number } };
const ETATS = { EN_RETARD: ["rouge", "En retard"], A_FAIRE: ["ambre", "À déposer"], SANS_ACCUSE: ["ambre", "Déposée sans accusé"], PROUVE: ["vert", "Preuve conservée"] } as const;

export default function DepotsPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [filtre, setFiltre] = useState<string>("");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/depots").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const joindre = async (id: string, form: HTMLFormElement) => {
    const f = new FormData(form);
    if (!(f.get("fichier") instanceof File) || !(f.get("fichier") as File).size) return toast.error("Joignez l'accusé de dépôt.");
    try { await envoiFormulaire(`/api/secretariat/depots/${id}/accuse`, f); toast.success("Accusé conservé avec son empreinte."); setOuvert(null); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement du registre…" /></div>;
  const lignes = filtre ? d.lignes.filter((l) => l.etat === filtre) : d.lignes;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Registre des dépôts" description="Les déclarations à déposer dans les 30 jours, celles en retard, et celles déposées dont il manque la preuve. Joignez l'accusé ou la quittance (PDF ou photo) : il est conservé avec son empreinte, et la déclaration passe à « déposée »." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(ETATS) as (keyof typeof ETATS)[]).map((e) => (
          <button key={e} onClick={() => setFiltre(filtre === e ? "" : e)} className={`text-left ${filtre === e ? "ring-2 ring-primary rounded-xl" : ""}`}>
            <Tuile libelle={ETATS[e][1]} valeur={{ EN_RETARD: d.synthese.enRetard, A_FAIRE: d.synthese.aFaire, SANS_ACCUSE: d.synthese.sansAccuse, PROUVE: d.synthese.prouves }[e]} />
          </button>
        ))}
      </div>
      {lignes.length === 0 ? <Vide>Rien dans cette vue.</Vide> : (
        <div className="apix-card divide-y divide-border">
          {lignes.map((l) => (
            <div key={l.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-medium">{l.type} {l.period} — {l.client}</p><p className="text-xs text-muted-foreground">Échéance {dateFr(l.dueDate)}{l.submittedDate ? ` · déposée le ${dateFr(l.submittedDate)}` : ""}{l.amount ? ` · ${fcfa(l.amount)}` : ""}{l.reference ? ` · réf. ${l.reference}` : ""}</p></div>
                <div className="flex items-center gap-2">
                  <Pastille ton={ETATS[l.etat][0]}>{ETATS[l.etat][1]}</Pastille>
                  {l.accuse ? <a href={`/api/secretariat/depots/${l.id}/accuse`} target="_blank" rel="noopener noreferrer" className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs" title={`Empreinte SHA-256 : ${l.accuse.empreinte}`}><FileCheck2 className="h-3 w-3" />Accusé</a>
                    : <button onClick={() => setOuvert(ouvert === l.id ? null : l.id)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"><Upload className="h-3 w-3" />Joindre l&apos;accusé</button>}
                </div>
              </div>
              {ouvert === l.id && (
                <form className="mt-3 grid gap-2 sm:grid-cols-4 sm:items-end" onSubmit={(e) => { e.preventDefault(); joindre(l.id, e.currentTarget); }}>
                  <label className="block text-sm sm:col-span-2">Accusé ou quittance<input name="fichier" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className={champ} /></label>
                  <label className="block text-sm">Référence<input name="reference" className={champ} defaultValue={l.reference ?? ""} /></label>
                  <label className="block text-sm">Date de dépôt<input name="dateDepot" type="date" className={champ} defaultValue={l.submittedDate?.slice(0, 10) ?? ""} /></label>
                  <button type="submit" className="apix-btn rounded-lg px-3 py-2 text-sm sm:col-span-4 sm:justify-self-end">Conserver la preuve</button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
