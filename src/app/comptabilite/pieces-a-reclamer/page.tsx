"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MessageCircle, Send, FileSearch, AlertTriangle } from "lucide-react";
import { toast } from "@/lib/toast";

// Agent de relance : chaque paiement sans justificatif devient une ligne de
// relance, regroupée par client, avec un message WhatsApp prêt à partir.

type Piece = { id: string; date: string; libelle: string; montant: number };
type Dossier = { clientId: string; nom: string; telephone: string | null; message: string; lienWhatsApp: string | null; pieces: Piece[]; total: number };

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });

export default function PiecesAReclamerPage() {
    const [dossiers, setDossiers] = useState<Dossier[] | null>(null);
    const [api, setApi] = useState(false);
    const [occupe, setOccupe] = useState<string | null>(null);
    const [ouvert, setOuvert] = useState<string | null>(null);

    const charger = useCallback(() => {
        fetch("/api/relances/pieces").then((r) => r.json()).then((d) => { setDossiers(d.dossiers ?? []); setApi(!!d.whatsappApi); }).catch(() => setDossiers([]));
    }, []);
    useEffect(() => { charger(); }, [charger]);

    const envoyer = async (d: Dossier) => {
        setOccupe(d.clientId);
        try {
            const r = await fetch("/api/relances/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "envoyer", clientId: d.clientId }) });
            const j = await r.json();
            if (r.ok) toast.success(`Relance envoyée à ${d.nom}`);
            else toast.error(j.error || "Envoi impossible", { duration: 9000 });
        } finally { setOccupe(null); }
    };

    const recues = async (d: Dossier, ids: string[]) => {
        setOccupe(d.clientId);
        try {
            const r = await fetch("/api/relances/pieces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "recue", ids }) });
            if (r.ok) { toast.success(`${ids.length} pièce(s) marquée(s) reçue(s)`); charger(); } else toast.error("Mise à jour impossible");
        } finally { setOccupe(null); }
    };

    const totalPieces = dossiers?.reduce((s, d) => s + d.pieces.length, 0) ?? 0;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="page-title">Pièces à réclamer</h2>
                <p className="page-subtitle">Les paiements sans justificatif, client par client, avec la relance WhatsApp déjà rédigée : la TPE sait exactement quoi photographier.</p>
            </div>

            {!api && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                    WhatsApp Business n&apos;est pas configuré : « Ouvrir dans WhatsApp » ouvre le message pré-rempli sur votre téléphone ou WhatsApp Web, il ne reste qu&apos;à appuyer sur Envoyer.
                </div>
            )}

            {dossiers === null ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>
            ) : dossiers.length === 0 ? (
                <div className="apix-card p-8 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    <p className="mt-2 font-semibold">Aucune pièce à réclamer.</p>
                    <p className="text-sm text-muted-foreground">Les paiements sans justificatif apparaîtront ici après l&apos;<Link className="underline" href="/mobile-money/import-releve">import d&apos;un relevé Wave / Orange Money</Link>.</p>
                </div>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">{totalPieces} pièce(s) manquante(s) chez {dossiers.length} client(s).</p>
                    <div className="space-y-4">
                        {dossiers.map((d) => (
                            <div key={d.clientId} className="apix-card p-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <div className="font-bold">{d.nom}</div>
                                        <div className="text-xs text-muted-foreground">{d.pieces.length} pièce(s) · {fcfa(d.total)} · {d.telephone ? `+${d.telephone}` : <span className="text-red-700">numéro absent ou invalide</span>}</div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button onClick={() => setOuvert(ouvert === d.clientId ? null : d.clientId)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm"><FileSearch className="h-4 w-4" />Détail</button>
                                        {d.lienWhatsApp && <a href={d.lienWhatsApp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm"><MessageCircle className="h-4 w-4" />Ouvrir dans WhatsApp</a>}
                                        {api && d.telephone && <button disabled={occupe === d.clientId} onClick={() => envoyer(d)} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">{occupe === d.clientId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Envoyer la relance</button>}
                                        <button disabled={occupe === d.clientId} onClick={() => recues(d, d.pieces.map((p) => p.id))} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400 px-3 py-2 text-sm text-emerald-800 disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Tout reçu</button>
                                    </div>
                                </div>
                                {ouvert === d.clientId && (
                                    <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
                                        <ul className="divide-y divide-border text-sm">
                                            {d.pieces.map((p) => (
                                                <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                                                    <span>{dateFr(p.date)} — {p.libelle}</span>
                                                    <span className="flex items-center gap-2 whitespace-nowrap">{fcfa(p.montant)}<button onClick={() => recues(d, [p.id])} className="text-xs underline">reçue</button></span>
                                                </li>
                                            ))}
                                        </ul>
                                        <pre className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs">{d.message}</pre>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
