"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Tuile } from "@/components/financement/ui";
import type { Menace, ReponsesIndependance } from "@/lib/cac/independance";
import { toast } from "@/lib/toast";

// Indépendance : déclaration annuelle de chaque membre, état des déclarations et menaces détectées sur les mandats.

type Reponse = {
  annee: number; questions: readonly { cle: string; libelle: string }[];
  mienne: { reponses: ReponsesIndependance; signeeLe: string | null } | null;
  membres?: { id: string; nom: string; role: string; signeeLe: string | null; liens: number }[];
  menaces?: Menace[];
};

export default function IndependancePage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [r, setR] = useState<ReponsesIndependance>({});
  const charger = useCallback(() => { appel<Reponse>("/api/cac/independance").then((x) => { setD(x); setR(x.mienne?.reponses ?? {}); }).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);
  const signer = async () => {
    try { await appel("/api/cac/independance", { method: "POST", body: JSON.stringify({ reponses: r }) }); toast.success("Déclaration signée."); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Commissariat aux comptes" titre="Indépendance" description="Chaque membre du cabinet signe sa déclaration annuelle. Pour les experts et administrateurs, l'écran recense les déclarations et détecte les menaces sur les mandats : services non-audit rendus à un client certifié, dépendance aux honoraires, ancienneté de l'associé signataire. Les seuils affichés sont des repères du Code IESBA ; le code de déontologie du pays fait foi." />
      {!d ? <LoadingState label="Chargement…" /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="apix-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Ma déclaration {d.annee}</h2>{d.mienne?.signeeLe ? <Pastille ton="vert">Signée le {dateFr(d.mienne.signeeLe)}</Pastille> : <Pastille ton="ambre">À signer</Pastille>}</div>
            {d.questions.map((q) => (
              <div key={q.cle} className="space-y-2 border-b border-border pb-3 text-sm">
                <p>{q.libelle}</p>
                <div className="flex gap-4">{(["NON", "OUI"] as const).map((v) => <label key={v} className="flex items-center gap-1.5"><input type="radio" name={q.cle} checked={r[q.cle]?.reponse === v} onChange={() => setR({ ...r, [q.cle]: { ...r[q.cle], reponse: v } })} /> {v === "OUI" ? "Oui" : "Non"}</label>)}</div>
                {r[q.cle]?.reponse === "OUI" && <input aria-label="Précision" className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs" placeholder="Précisez le client et la nature du lien" value={r[q.cle]?.precision ?? ""} onChange={(e) => setR({ ...r, [q.cle]: { reponse: "OUI", precision: e.target.value } })} />}
              </div>
            ))}
            <button type="button" className="apix-btn inline-flex items-center gap-1.5" onClick={signer}><ShieldCheck className="h-4 w-4" /> Signer ma déclaration</button>
          </section>
          {d.membres && (
            <section className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Tuile libelle="Déclarations signées" valeur={`${d.membres.filter((m) => m.signeeLe).length} / ${d.membres.length}`} />
                <Tuile libelle="Menaces détectées" valeur={d.menaces?.length ?? 0} />
              </div>
              <div className="apix-card p-5">
                <p className="mb-2 text-sm font-semibold">Menaces sur les mandats</p>
                {!d.menaces?.length ? <p className="text-sm text-emerald-700">Aucune menace détectée à partir des missions, honoraires et mandats enregistrés.</p> : (
                  <ul className="space-y-2">{d.menaces.map((m, i) => <li key={i} className="flex gap-2 text-sm">{m.gravite === "BLOQUANT" ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}<span><Link className="font-medium hover:underline" href={`/clients/${m.clientId}`}>{m.client}</Link> — {m.texte}</span></li>)}</ul>
                )}
              </div>
              <div className="apix-card overflow-x-auto p-0">
                <table className="w-full text-sm"><thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Membre</th><th className="p-3">Déclaration</th><th className="p-3">Liens déclarés</th></tr></thead>
                  <tbody>{d.membres.map((m) => <tr key={m.id} className="border-b border-border/60"><td className="p-3">{m.nom}</td><td className="p-3">{m.signeeLe ? <Pastille ton="vert">{dateFr(m.signeeLe)}</Pastille> : <Pastille ton="ambre">Non signée</Pastille>}</td><td className="p-3">{m.liens ? <Pastille ton="rouge">{m.liens}</Pastille> : "—"}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
