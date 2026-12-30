"use client";

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LiasseHeader, LiasseClientInfo } from '@/components/etats-financiers/print/LiasseHeader';
import { clsx } from 'clsx';
import { libelleAffiche } from '@/lib/i18n/etats-financiers';
import { LoadingState } from "@/components/ui/LoadingState";

// ─────────────────────────────────────────────────────────────────────────────
// Cette page appelait l'API résultat sans clientId ni période : sans filtre,
// l'API agrège les écritures de tous les clients et toutes les périodes,
// ce qui n'a aucun sens pour un compte de résultat imprimable au nom d'un
// client précis. Les paramètres ?clientId= et ?periode= sont désormais
// requis.
// ─────────────────────────────────────────────────────────────────────────────

function PrintResultatInner() {
    const searchParams = useSearchParams();
    const clientId = searchParams?.get('clientId') || '';
    const periode = searchParams?.get('periode') || '';

    const [compteResultat, setCompteResultat] = useState<any[]>([]);
    const [client, setClient] = useState<LiasseClientInfo | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!clientId || !periode) {
            setLoading(false);
            return;
        }
        Promise.all([
            fetch(`/api/comptabilite/etats-financiers/resultat?clientId=${clientId}&periode=${periode}`).then(res => res.json()),
            fetch(`/api/clients/${clientId}`).then(res => res.json()),
        ])
            .then(([resultatData, clientData]) => {
                setCompteResultat(resultatData.resultat || []);
                setClient(clientData.client || null);
            })
            .finally(() => setLoading(false));
    }, [clientId, periode]);

    if (!clientId || !periode) {
        return <div className="p-8 text-sm">Client et période requis (paramètres ?clientId=&amp;periode= manquants).</div>;
    }

    if (loading) {
        return <LoadingState />;
    }

    return (
        <div className="font-serif text-[10px]">
            <LiasseHeader title="COMPTE DE RÉSULTAT" client={client} year={periode.slice(0, 4)} />

            <table className="w-full border-collapse border border-black">
                <thead>
                    <tr className="bg-slate-100 text-center font-bold">
                        <th className="border border-black px-1 py-1 w-10">REF</th>
                        <th className="border border-black px-2 py-1 text-left">LIBELLÉS</th>
                        <th className="border border-black px-2 py-1 w-24">EXERCICE N</th>
                        <th className="border border-black px-2 py-1 w-24">EXERCICE N-1</th>
                    </tr>
                </thead>
                <tbody>
                    {compteResultat.map((row, idx) => (
                        <tr key={idx} className={clsx(
                            row.isTotal ? "font-bold bg-slate-50" : "",
                            // Soldes intermediaires de gestion (marge commerciale, valeur
                            // ajoutee, EBE, resultat d exploitation...) : ce sont les reperes
                            // de lecture d un compte de resultat. La version ecran les met
                            // deja en evidence via isSIG ; cette version imprimee testait
                            // row.level, un champ qui n existe sur aucune ligne renvoyee par
                            // le moteur SYSCOHADA — la condition etait donc toujours fausse
                            // et le document remis au client perdait ces reperes.
                            row.isSIG ? "bg-slate-200 font-bold" : ""
                        )}>
                            <td className="border border-black px-1 py-1 text-center font-mono">{row.code}</td>
                            <td className="border border-black px-2 py-1">
                                {(row.isTotal ? (x: string) => x.toUpperCase() : (x: string) => x)(libelleAffiche(row.code, row.label, searchParams.get("langue"), searchParams.get("bilingue") === "1"))}
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-mono">
                                {Math.abs(row.netN || 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 })}
                                {(row.netN || 0) < 0 ? " (X)" : ""}
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-mono">
                                {Math.abs(row.netN1 || 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 })}
                                {(row.netN1 || 0) < 0 ? " (X)" : ""}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="mt-4 text-[10px] italic">
                <p>(X) Montant négatif ou solde créditeur pour les charges, montant négatif ou solde débiteur pour les produits.</p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-8 print:break-inside-avoid">
                <div className="border border-black p-4 h-24 text-center">
                    <p className="underline font-bold mb-2">L'EXPERT COMPTABLE</p>
                    <p className="text-[10px] italic">(Cachet et Signature)</p>
                </div>
                <div className="border border-black p-4 h-24 text-center">
                    <p className="underline font-bold mb-2">LE DIRIGEANT</p>
                    <p className="text-[10px] italic">(Cachet et Signature)</p>
                </div>
            </div>
        </div>
    );
}

export default function PrintResultatPage() {
    return (
        <Suspense fallback={<LoadingState />}>
            <PrintResultatInner />
        </Suspense>
    );
}
