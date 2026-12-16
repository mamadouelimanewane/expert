"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, CheckCircle2, AlertTriangle, Save } from "lucide-react";
import { toast } from "@/lib/toast";
import { LoadingState } from "@/components/ui/LoadingState";

// ─────────────────────────────────────────────────────────────────────────────
// Identité légale du cabinet : mentions obligatoires de ses factures
// d'honoraires (raison sociale, NINEA, RCCM, adresse). Tant qu'elles manquent,
// une facture ne peut pas être émise.
// ─────────────────────────────────────────────────────────────────────────────

type Identite = { nom: string; pays: string; raisonSociale: string; ninea: string; rccm: string; adresse: string; ville: string; email: string; phone: string; numeroOrdre: string };

const CHAMPS: { cle: keyof Identite; label: string; aide?: string; requis?: boolean; type?: string }[] = [
    { cle: "raisonSociale", label: "Raison sociale", aide: "Telle qu'inscrite au registre du commerce.", requis: true },
    { cle: "ninea", label: "NINEA", aide: "Ou identifiant fiscal du pays (IFU, NIF).", requis: true },
    { cle: "rccm", label: "RCCM", requis: true },
    { cle: "numeroOrdre", label: "N° d'inscription au tableau de l'Ordre", aide: "ONECCA ou ordre national." },
    { cle: "adresse", label: "Adresse", requis: true },
    { cle: "ville", label: "Ville" },
    { cle: "phone", label: "Téléphone", type: "tel" },
    { cle: "email", label: "Email de facturation", type: "email" },
];

export default function IdentiteCabinetPage() {
    const { data: session } = useSession();
    const estAdmin = (session?.user as { role?: string } | undefined)?.role === "ADMIN";
    const [valeurs, setValeurs] = useState<Identite | null>(null);
    const [manquants, setManquants] = useState<string[]>([]);
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");

    useEffect(() => {
        fetch("/api/cabinet/identite")
            .then(async (r) => {
                const d = await r.json();
                if (!r.ok) { setErreur(d.error || "Lecture impossible."); return; }
                const c = d.cabinet;
                setValeurs({ nom: c.nom ?? "", pays: c.pays ?? "SN", raisonSociale: c.raisonSociale ?? "", ninea: c.ninea ?? "", rccm: c.rccm ?? "", adresse: c.adresse ?? "", ville: c.ville ?? "", email: c.email ?? "", phone: c.phone ?? "", numeroOrdre: c.numeroOrdre ?? "" });
                setManquants(d.manquants ?? []);
            })
            .catch(() => setErreur("Lecture impossible."));
    }, []);

    const enregistrer = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!valeurs) return;
        setEnvoi(true);
        try {
            const corps = { raisonSociale: valeurs.raisonSociale, ninea: valeurs.ninea, rccm: valeurs.rccm, adresse: valeurs.adresse, ville: valeurs.ville, email: valeurs.email, phone: valeurs.phone, numeroOrdre: valeurs.numeroOrdre };
            const r = await fetch("/api/cabinet/identite", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
            const d = await r.json();
            if (!r.ok) { toast.error(d.error || "Enregistrement refusé"); return; }
            setManquants(d.manquants ?? []);
            toast.success("Identité du cabinet enregistrée");
        } catch {
            toast.error("Enregistrement impossible.");
        } finally { setEnvoi(false); }
    };

    if (erreur) return <p className="text-sm text-rose-600">{erreur}</p>;
    if (!valeurs) return <LoadingState label="Chargement de l'identité du cabinet…" skeleton="rows" count={4} />;

    return (
        <div className="space-y-6 max-w-3xl">
            <Link href="/settings" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="w-4 h-4" /> Paramètres</Link>
            <div>
                <h2 className="page-title">Identité du cabinet</h2>
                <p className="page-subtitle">Ces mentions figurent sur chaque facture d&apos;honoraires. Une facture ne peut pas être émise tant que les champs requis ne sont pas remplis.</p>
            </div>

            <div className={`rounded-xl border p-4 text-sm ${manquants.length ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"}`}>
                {manquants.length ? (
                    <p className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> <span><b>À compléter :</b> {manquants.join(", ")}.</span></p>
                ) : (
                    <p className="flex items-center gap-2 font-bold"><CheckCircle2 className="w-4 h-4" /> Identité complète : vos factures portent toutes les mentions requises côté émetteur.</p>
                )}
            </div>

            <form onSubmit={enregistrer} className="apix-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CHAMPS.map((ch) => (
                    <label key={ch.cle} className={ch.cle === "adresse" || ch.cle === "raisonSociale" ? "block sm:col-span-2" : "block"}>
                        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{ch.label}{ch.requis && <span className="text-rose-600"> *</span>}</span>
                        <input
                            type={ch.type ?? "text"}
                            value={valeurs[ch.cle]}
                            onChange={(e) => setValeurs((v) => (v ? { ...v, [ch.cle]: e.target.value } : v))}
                            placeholder={ch.cle === "raisonSociale" ? valeurs.nom : undefined}
                            disabled={!estAdmin}
                            className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm disabled:opacity-60"
                        />
                        {ch.aide && <span className="block mt-1 text-[11px] text-muted-foreground">{ch.aide}</span>}
                    </label>
                ))}
                <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-2">
                    <p className="text-xs text-muted-foreground">{estAdmin ? "Réservé aux administrateurs du cabinet." : "Seul un administrateur du cabinet peut modifier ces informations."}</p>
                    <button type="submit" disabled={envoi || !estAdmin} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-sm disabled:opacity-50">
                        <Save className="w-4 h-4" /> {envoi ? "Enregistrement…" : "Enregistrer"}
                    </button>
                </div>
            </form>
        </div>
    );
}
