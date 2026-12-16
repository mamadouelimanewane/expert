"use client";

import { useEffect, useState } from "react";
import { CreditCard, Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";

// ─────────────────────────────────────────────────────────────────────────────
// Paiement en ligne d'une facture émise via l'agrégateur Versus Fintech :
// le cabinet génère un lien et l'envoie au client. La facture passe en
// « Payée » d'elle-même quand Versus confirme le paiement (webhook contre-vérifié).
// ─────────────────────────────────────────────────────────────────────────────

type Service = { id: number; nom: string };
type Resultat = { lien: string | null; liensParMoyen: Record<string, string> | null; instructions: string | null; reference: string };

export function PaiementVersusCard({ invoiceId, telephoneClient }: { invoiceId: string; telephoneClient?: string | null }) {
    const [etat, setEtat] = useState<{ configure: boolean; services: Service[]; erreur?: string } | null>(null);
    const [serviceId, setServiceId] = useState<string>("");
    const [numero, setNumero] = useState(telephoneClient ?? "");
    const [envoi, setEnvoi] = useState(false);
    const [resultat, setResultat] = useState<Resultat | null>(null);

    useEffect(() => {
        fetch("/api/payments/versus").then((r) => r.json()).then(setEtat).catch(() => setEtat({ configure: false, services: [] }));
    }, []);

    if (!etat) return null;
    if (!etat.configure) {
        return (
            <div className="apix-card p-5 text-sm text-muted-foreground">
                <p className="font-bold text-foreground flex items-center gap-2"><CreditCard className="w-4 h-4" /> Paiement en ligne (Versus)</p>
                <p className="mt-1">Non configuré sur ce serveur : renseignez les variables VERSUS_BASE_URL, VERSUS_LOGIN, VERSUS_PASSWORD et VERSUS_WEBHOOK_TOKEN.</p>
            </div>
        );
    }

    const demander = async () => {
        setEnvoi(true);
        try {
            const corps = serviceId ? { invoiceId, serviceId: Number(serviceId), numeroCompte: numero } : { invoiceId };
            const r = await fetch("/api/payments/versus", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
            const d = await r.json();
            if (!r.ok) { toast.error(d.error || "Demande refusée"); return; }
            setResultat(d);
            toast.success("Demande de paiement créée");
        } catch {
            toast.error("Demande de paiement impossible.");
        } finally { setEnvoi(false); }
    };

    const copier = async (texte: string) => {
        try { await navigator.clipboard.writeText(texte); toast.success("Lien copié"); } catch { toast.error("Copie impossible"); }
    };

    return (
        <div className="apix-card p-5 space-y-4">
            <div>
                <p className="font-bold flex items-center gap-2"><CreditCard className="w-4 h-4 text-primary" /> Paiement en ligne (Versus)</p>
                <p className="text-xs text-muted-foreground mt-1">Générez un lien de paiement à envoyer au client. La facture passera en « Payée » automatiquement quand Versus confirmera le paiement.</p>
            </div>
            {etat.erreur && <p className="text-xs text-amber-700">{etat.erreur}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Moyen de paiement</span>
                    <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm">
                        <option value="">Au choix du client (page Versus)</option>
                        {etat.services.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                    </select>
                </label>
                {serviceId && (
                    <label className="block">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Numéro du payeur</span>
                        <input value={numero} onChange={(e) => setNumero(e.target.value)} inputMode="tel" className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm" />
                    </label>
                )}
            </div>
            <button type="button" onClick={demander} disabled={envoi || (!!serviceId && !numero.trim())} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-bold text-sm disabled:opacity-50">
                {envoi ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />} Générer le lien de paiement
            </button>
            {resultat && (
                <div className="rounded-xl border border-border p-4 text-sm space-y-2">
                    <p className="text-xs text-muted-foreground">Référence : <span className="font-mono">{resultat.reference}</span></p>
                    {resultat.lien && (
                        <div className="flex flex-wrap items-center gap-2">
                            <a href={resultat.lien} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-bold text-primary break-all">{resultat.lien} <ExternalLink className="w-3.5 h-3.5 shrink-0" /></a>
                            <button type="button" onClick={() => copier(resultat.lien!)} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border"><Copy className="w-3.5 h-3.5" /> Copier</button>
                        </div>
                    )}
                    {resultat.liensParMoyen && Object.entries(resultat.liensParMoyen).map(([moyen, lien]) => (
                        <p key={moyen}><span className="font-semibold">{moyen}</span> : <a href={lien} target="_blank" rel="noopener noreferrer" className="text-primary break-all">{lien}</a></p>
                    ))}
                    {resultat.instructions && <p className="text-muted-foreground whitespace-pre-line">{resultat.instructions}</p>}
                    {!resultat.lien && !resultat.liensParMoyen && !resultat.instructions && <p className="text-muted-foreground">Demande créée ; le client reçoit les instructions de Versus.</p>}
                </div>
            )}
        </div>
    );
}
