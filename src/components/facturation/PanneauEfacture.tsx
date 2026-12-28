"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Download, FileCode2, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "@/lib/toast";
import { PanneauFne } from "./PanneauFne";

type Etat = { format: string; empreinte: string; scelleeAt: string; avertissements: string[]; transmission: { statut: string; at: string; reference?: string | null; message?: string | null } };
type Reponse = { regime?: string; verification: { conforme: boolean; erreurs: string[]; avertissements: string[] }; empreinte: string; etat: Etat | null; plateformeConfiguree: boolean };

const STATUTS: Record<string, string> = { NON_CONFIGUREE: "Scellée — en attente de la plateforme officielle", TRANSMISE: "Transmise à l'administration", ECHEC: "Échec de transmission" };

/** Facture électronique : mentions obligatoires, format UBL, empreinte et transmission. */
export function PanneauEfacture({ invoiceId, statut, tauxTva = 18 }: { invoiceId: string; statut: string; tauxTva?: number }) {
  const [d, setD] = useState<Reponse | null>(null);
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(() => { fetch(`/api/invoices/${invoiceId}/efacture`).then((r) => r.json()).then(setD).catch(() => {}); }, [invoiceId]);
  useEffect(() => { charger(); }, [charger, statut]);

  const sceller = async () => {
    setOccupe(true);
    try {
      const r = await fetch(`/api/invoices/${invoiceId}/efacture`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Échec.");
      toast.success(STATUTS[j.etat.transmission.statut] ?? "Facture scellée");
      charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  if (!d) return null;
  if (d.regime === "FNE") return <PanneauFne invoiceId={invoiceId} statut={statut} tauxTva={tauxTva} />;
  const emise = statut !== "DRAFT" && statut !== "CANCELLED";
  return (
    <div className="rounded-2xl border border-border bg-card p-5 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold"><FileCode2 className="h-5 w-5" /> Facture électronique</h2>
        <div className="flex gap-2">
          <a href={`/api/invoices/${invoiceId}/efacture?format=xml`} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-bold"><Download className="h-4 w-4" /> XML (UBL 2.1)</a>
          {emise && <button onClick={sceller} disabled={occupe || !d.verification.conforme} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-[#FFFFFF] disabled:opacity-50">{occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}{d.etat ? "Re-vérifier" : d.plateformeConfiguree ? "Sceller et transmettre" : "Sceller"}</button>}
        </div>
      </div>
      <div className="mt-3 space-y-1 text-sm">
        {d.verification.conforme
          ? <p className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Mentions obligatoires présentes.</p>
          : d.verification.erreurs.map((e) => <p key={e} className="flex items-center gap-2 text-rose-600"><TriangleAlert className="h-4 w-4" /> {e}</p>)}
        {d.verification.avertissements.map((e) => <p key={e} className="text-xs text-amber-600">{e}</p>)}
        {d.etat && (
          <div className="mt-2 rounded-lg bg-muted/50 p-3 text-xs">
            <p className="font-semibold">{STATUTS[d.etat.transmission.statut] ?? d.etat.transmission.statut}{d.etat.transmission.reference ? ` — réf. ${d.etat.transmission.reference}` : ""}</p>
            <p className="mt-1 break-all text-muted-foreground">Empreinte SHA-256 : {d.etat.empreinte}</p>
            {d.etat.empreinte !== d.empreinte && <p className="mt-1 text-rose-600">La facture a changé depuis le scellement.</p>}
            {d.etat.transmission.message && <p className="mt-1 text-muted-foreground">{d.etat.transmission.message}</p>}
          </div>
        )}
        {!d.plateformeConfiguree && <p className="text-xs text-muted-foreground">La transmission automatique s&apos;activera quand l&apos;arrêté d&apos;application et la plateforme officielle de la DGID seront publiés ; la facture est déjà produite au format structuré international (UBL 2.1).</p>}
      </div>
    </div>
  );
}
