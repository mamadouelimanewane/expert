"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CheckCircle2, Loader2, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "@/lib/toast";
import { confirmer } from "@/components/ui/Confirmation";

type EtatFne = { statut: string; at: string; reference?: string | null; token?: string | null; ncc?: string | null; stickers?: number | null; alerte?: string | null; message?: string | null };
type Reponse = { verification: { conforme: boolean; erreurs: string[]; avertissements: string[] }; etat: { fne?: EtatFne; avoir?: EtatFne } | null; plateformeConfiguree: boolean; mode: string | null };

const MOYENS: [string, string][] = [["transfer", "Virement"], ["mobile-money", "Mobile money"], ["check", "Chèque"], ["cash", "Espèces"], ["card", "Carte"], ["deferred", "À crédit"]];

/** Côte d'Ivoire : certification de la facture par la plateforme FNE de la DGI. */
export function PanneauFne({ invoiceId, statut, tauxTva }: { invoiceId: string; statut: string; tauxTva: number }) {
  const [d, setD] = useState<Reponse | null>(null);
  const [moyen, setMoyen] = useState("transfer");
  const [exoneration, setExoneration] = useState("");
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(() => {
    fetch(`/api/invoices/${invoiceId}/efacture${exoneration ? `?exoneration=${exoneration}` : ""}`).then((r) => r.json()).then(setD).catch(() => {});
  }, [invoiceId, exoneration]);
  useEffect(() => { charger(); }, [charger, statut]);

  const envoyer = async (action?: "avoir") => {
    if (action === "avoir" && !(await confirmer("Certifier un avoir annulant toute la facture auprès de la DGI ? Cette opération ne peut pas être annulée.", { titre: "Avoir FNE", confirmer: "Certifier l'avoir" }))) return;
    if (!action && !(await confirmer("Envoyer la facture à la DGI pour certification ? Une facture certifiée ne peut plus être modifiée : toute correction passera par un avoir.", { titre: "Certification FNE", confirmer: "Certifier" }))) return;
    setOccupe(true);
    try {
      const r = await fetch(`/api/invoices/${invoiceId}/efacture`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action ? { action } : { moyenPaiement: moyen, exoneration: exoneration || undefined }) });
      const j = await r.json();
      const e: EtatFne | undefined = action ? j.etat?.avoir : j.etat?.fne;
      if (!r.ok) throw new Error(e?.message || j.error || "Échec.");
      toast.success(action ? `Avoir certifié — réf. ${e?.reference}` : `Facture certifiée — réf. ${e?.reference}`);
      charger();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Erreur"); charger(); } finally { setOccupe(false); }
  };

  if (!d) return null;
  const fne = d.etat?.fne;
  const certifiee = fne?.statut === "CERTIFIEE";
  const emise = statut !== "DRAFT" && statut !== "CANCELLED";
  const lienToken = fne?.token && /^https?:\/\//.test(fne.token) ? fne.token : null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold"><ShieldCheck className="h-5 w-5" /> Facture normalisée électronique (DGI Côte d&apos;Ivoire)</h2>
        {d.mode && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${d.mode === "PRODUCTION" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{d.mode === "PRODUCTION" ? "Production" : "Plateforme de test"}</span>}
      </div>

      {certifiee ? (
        <div className="mt-3 space-y-1 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold"><BadgeCheck className="h-4 w-4" /> Certifiée par la DGI — réf. {fne.reference}</p>
          {fne.ncc && <p className="text-xs">NCC émetteur : {fne.ncc}</p>}
          {fne.token && <p className="break-all text-xs">Code de vérification : {lienToken ? <a className="underline" href={lienToken} target="_blank" rel="noreferrer">{fne.token}</a> : fne.token}</p>}
          <p className="text-xs">Le jour {new Date(fne.at).toLocaleString("fr-FR")}{typeof fne.stickers === "number" ? ` · stickers restants : ${fne.stickers.toLocaleString("fr-FR")}` : ""}</p>
          {fne.alerte && <p className="text-xs text-amber-700">{fne.alerte}</p>}
          {d.etat?.avoir?.statut === "CERTIFIEE"
            ? <p className="mt-1 text-xs font-semibold">Avoir certifié — réf. {d.etat.avoir.reference}</p>
            : <button type="button" onClick={() => envoyer("avoir")} disabled={occupe} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 disabled:opacity-50"><RotateCcw className="h-3.5 w-3.5" /> Certifier un avoir total</button>}
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          {d.verification.conforme
            ? <p className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Informations exigées par la DGI présentes.</p>
            : d.verification.erreurs.map((e) => <p key={e} className="flex items-center gap-2 text-rose-700"><TriangleAlert className="h-4 w-4" /> {e}</p>)}
          {d.verification.avertissements.map((e) => <p key={e} className="text-xs text-amber-700">{e}</p>)}
          {fne?.statut === "ECHEC" && <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-800">Dernière tentative refusée : {fne.message}</p>}
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-muted-foreground">Moyen de paiement
              <select value={moyen} onChange={(e) => setMoyen(e.target.value)} className="mt-1 block rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground">{MOYENS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            {tauxTva === 0 && (
              <label className="text-xs font-medium text-muted-foreground">Motif d&apos;exonération
                <select value={exoneration} onChange={(e) => setExoneration(e.target.value)} className="mt-1 block rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground">
                  <option value="">Choisir…</option><option value="CONVENTIONNELLE">Conventionnelle (TVAC)</option><option value="LEGALE">Légale (TVAD)</option>
                </select>
              </label>
            )}
            {emise && d.plateformeConfiguree && (
              <button type="button" onClick={() => envoyer()} disabled={occupe || !d.verification.conforme} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-[#FFFFFF] disabled:opacity-50">
                {occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Certifier auprès de la DGI
              </button>
            )}
          </div>
          {!emise && <p className="text-xs text-muted-foreground">Émettez d&apos;abord la facture pour pouvoir la certifier.</p>}
          {!d.plateformeConfiguree && <p className="text-xs text-muted-foreground">Pour certifier, l&apos;administrateur du cabinet renseigne l&apos;adresse et la clé de votre espace FNE dans <Link className="underline" href="/settings/connecteurs">Paramètres › Facture électronique et paiements</Link>.</p>}
        </div>
      )}
    </div>
  );
}
