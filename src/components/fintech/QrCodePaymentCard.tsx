"use client";

import { useMemo, useState } from "react";
import { QrCode, Copy, Check, Smartphone, MessageCircle, CheckCircle2 } from "lucide-react";

interface QrCodePaymentCardProps {
    reference: string;
    montantFCFA: number;
    beneficiaire: string;
    telephoneClient?: string;
    operateurInitial?: "WAVE" | "ORANGE_MONEY" | "MTN_MOMO";
    onMarquerPaye?: () => Promise<void> | void;
    dejaPaye?: boolean;
}

/** Génère une matrice déterministe 21x21 pseudo-QR visuelle à partir d'une chaîne */
function genererMatriceQR(texte: string): boolean[][] {
    const N = 21;
    const grid: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));

    const poserFinder = (r0: number, c0: number) => {
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
                const border = r === 0 || r === 6 || c === 0 || c === 6;
                const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                grid[r0 + r][c0 + c] = border || center;
            }
        }
    };
    poserFinder(0, 0);
    poserFinder(0, N - 7);
    poserFinder(N - 7, 0);

    let seed = 2166136261;
    for (let i = 0; i < texte.length; i++) {
        seed ^= texte.charCodeAt(i);
        seed = Math.imul(seed, 16777619);
    }

    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            const dansFinder =
                (r < 8 && c < 8) ||
                (r < 8 && c >= N - 8) ||
                (r >= N - 8 && c < 8);
            if (dansFinder) continue;
            seed ^= (r * 31 + c * 17);
            seed = Math.imul(seed, 16777619);
            grid[r][c] = (seed >>> 0) % 2 === 0;
        }
    }
    return grid;
}

export function QrCodePaymentCard({
    reference,
    montantFCFA,
    beneficiaire,
    telephoneClient = "",
    operateurInitial = "WAVE",
    onMarquerPaye,
    dejaPaye = false,
}: QrCodePaymentCardProps) {
    const [operateur, setOperateur] = useState<"WAVE" | "ORANGE_MONEY" | "MTN_MOMO">(operateurInitial);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);

    const paymentUrl = useMemo(() => {
        const prefix =
            operateur === "WAVE"
                ? "https://pay.wave.com/m/cabinet360/checkout"
                : operateur === "ORANGE_MONEY"
                ? "https://om.orange.sn/pay/cabinet360"
                : "https://momo.mtn.com/pay/cabinet360";
        return `${prefix}?ref=${encodeURIComponent(reference)}&amount=${Math.round(montantFCFA)}&currency=XOF`;
    }, [operateur, reference, montantFCFA]);

    const matrice = useMemo(() => genererMatriceQR(paymentUrl), [paymentUrl]);

    const copierLien = async () => {
        try {
            await navigator.clipboard.writeText(paymentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            // Ignorer si presse-papier indisponible
        }
    };

    const ouvrirWhatsApp = () => {
        const msg = `Bonjour, voici votre lien de règlement sécurisé (${operateur}) pour la facture ${reference} d'un montant de ${Math.round(montantFCFA).toLocaleString("fr-FR")} FCFA : ${paymentUrl}`;
        const tel = telephoneClient.replace(/\D/g, "");
        const waUrl = tel
            ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`
            : `https://wa.me/?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
    };

    const simulerEncaissement = async () => {
        if (!onMarquerPaye) return;
        setBusy(true);
        try {
            await onMarquerPaye();
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#003d3d] text-[#00f872] flex items-center justify-center">
                        <QrCode className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">Encaissement 1-Clic Mobile Money</h3>
                        <p className="text-[11px] text-slate-500">Bénéficiaire : {beneficiaire} · Réf {reference}</p>
                    </div>
                </div>

                <div className="flex gap-1.5">
                    {(["WAVE", "ORANGE_MONEY", "MTN_MOMO"] as const).map((op) => (
                        <button
                            key={op}
                            type="button"
                            onClick={() => setOperateur(op)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                                operateur === op
                                    ? "bg-[#003d3d] text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                            style={operateur === op ? { color: "#ffffff" } : undefined}
                        >
                            {op === "WAVE" ? "🌊 Wave" : op === "ORANGE_MONEY" ? "🍊 OM" : "🟡 MoMo"}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
                {/* SVG QR Code */}
                <div className="p-3 bg-white rounded-2xl border-2 border-[#003d3d]/15 shadow-xs shrink-0">
                    <svg width="126" height="126" viewBox="0 0 21 21" aria-label={`QR Code paiement ${reference}`}>
                        <rect width="21" height="21" fill="#ffffff" />
                        {matrice.map((row, r) =>
                            row.map((on, c) =>
                                on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#003d3d" /> : null
                            )
                        )}
                    </svg>
                </div>

                <div className="flex-1 min-w-0 space-y-3 w-full">
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                        <div className="text-[11px] text-slate-500 font-medium">Montant à encaisser</div>
                        <div className="text-xl font-black text-[#003d3d] font-mono">
                            {Math.round(montantFCFA).toLocaleString("fr-FR")} F CFA
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono truncate mt-1" title={paymentUrl}>
                            {paymentUrl}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={copierLien}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied ? "Lien copié !" : "Copier lien"}
                        </button>

                        <button
                            type="button"
                            onClick={ouvrirWhatsApp}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#25D366] hover:bg-[#20ba59] text-white transition"
                            style={{ color: "#ffffff" }}
                        >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Envoyer WhatsApp
                        </button>

                        {!dejaPaye && onMarquerPaye && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={simulerEncaissement}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] transition"
                            >
                                <Smartphone className="w-3.5 h-3.5" />
                                {busy ? "Lettrage..." : "Confirmer paiement & Lettrer 582/411"}
                            </button>
                        )}

                        {dejaPaye && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800">
                                <CheckCircle2 className="w-4 h-4" />
                                Encaissée &amp; Lettrée
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
