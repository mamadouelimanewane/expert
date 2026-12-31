"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
import { useEffect, useState } from "react";
import {
    QrCode,
    Smartphone,
    CheckCircle2,
    Clock,
    TrendingUp,
    ArrowRightLeft,
    Receipt
} from "lucide-react";
import { QrCodePaymentCard } from "@/components/fintech/QrCodePaymentCard";
import { cn } from "@/lib/utils";

interface FactureLienItem {
    id: string;
    numero: string;
    client: string;
    telephone: string;
    montant: number;
    echeance: string;
    statut: "EN_ATTENTE" | "PAYEE";
    operateur: "WAVE" | "ORANGE_MONEY" | "MTN_MOMO";
    ecritureLettrage?: string;
}

const DEMO_FACTURES_LIENS: FactureLienItem[] = [
    { id: "fac-1", numero: "FAC-2026-0142", client: "Sahel Construction SA", telephone: "+221776412089", montant: 1_850_000, echeance: "2026-04-05", statut: "EN_ATTENTE", operateur: "WAVE" },
    { id: "fac-2", numero: "FAC-2026-0143", client: "Société Ivoirienne de Banque (SIB)", telephone: "+2250708412210", montant: 3_200_000, echeance: "2026-04-10", statut: "EN_ATTENTE", operateur: "ORANGE_MONEY" },
    { id: "fac-3", numero: "FAC-2026-0139", client: "Dakar Transit Logistique", telephone: "+221785128814", montant: 940_000, echeance: "2026-03-28", statut: "PAYEE", operateur: "WAVE", ecritureLettrage: "D 582100 / C 411100 (Lettrage OK)" },
    { id: "fac-4", numero: "FAC-2026-0145", client: "Teranga Tech Solutions", telephone: "+221773109562", montant: 650_000, echeance: "2026-04-15", statut: "EN_ATTENTE", operateur: "WAVE" },
];

export default function EncaissementLiensPage() {
    const [items, setItems] = useState<FactureLienItem[]>(DEMO_FACTURES_LIENS);
    const [selectedId, setSelectedId] = useState<string>(DEMO_FACTURES_LIENS[0].id);

    useEffect(() => {
        fetch("/api/invoices?limit=15")
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                const list = data?.invoices;
                if (Array.isArray(list) && list.length > 0) {
                    const mapped: FactureLienItem[] = list.slice(0, 10).map((inv: any) => ({
                        id: inv.id,
                        numero: inv.invoiceNumber || "FAC-CAB",
                        client: inv.client?.companyName || [inv.client?.firstName, inv.client?.lastName].filter(Boolean).join(" ") || "Client Cabinet",
                        telephone: inv.client?.phone || "",
                        montant: Number(inv.total || 0),
                        echeance: inv.dueDate ? new Date(inv.dueDate).toISOString().slice(0, 10) : "2026-04-15",
                        statut: inv.status === "PAID" ? "PAYEE" : "EN_ATTENTE",
                        operateur: "WAVE",
                        ecritureLettrage: inv.status === "PAID" ? "D 582100 / C 411100 (Lettrage OK)" : undefined,
                    }));
                    setItems(mapped);
                    setSelectedId(mapped[0].id);
                }
            })
            .catch(() => {
                // Conserver le fallback démo
            });
    }, []);

    const active = items.find((i) => i.id === selectedId) ?? items[0];
    const totalEnAttente = items.filter((i) => i.statut === "EN_ATTENTE").reduce((s, i) => s + i.montant, 0);
    const totalEncaisse = items.filter((i) => i.statut === "PAYEE").reduce((s, i) => s + i.montant, 0);

    const confirmerPaiement = (id: string) => {
        setItems((prev) =>
            prev.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          statut: "PAYEE",
                          ecritureLettrage: `D 582100 (${item.montant.toLocaleString("fr-FR")} F) / C 411100 · Lettrée`,
                      }
                    : item
            )
        );
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
      <BandeauExemple texte="Les factures affichées sont inventées." lien={{ href: "/billing", libelle: "Factures d'honoraires réelles" }} />
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <QrCode className="w-3.5 h-3.5" />
                                    Encaissement Instantané
                                </span>
                                <span className="text-xs text-emerald-200/80">Fintech · Boucle Facturation ⇄ Mobile Money</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Liens de Paiement &amp; QR Codes Wave / Orange Money
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Générez un QR Code et un lien de règlement sécurisé sur chaque facture d&apos;honoraires ou facture PME, transmettez-le sur WhatsApp et lettrez automatiquement le compte 411.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Reste à encaisser</span>
                            <div className="text-xl font-bold text-amber-300 mt-0.5">
                                {totalEnAttente.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Factures avec lien actif</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Encaissé &amp; Lettré</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                {totalEncaisse.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Imputé en 582100</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Délai moyen règlement</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                2,4 jours
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">-68% vs virement papier</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Auto-lettrage</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                D 582 / C 411
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Écriture SYSCOHADA directe</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Liste des factures */}
                <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-[#003d3d]" />
                            Factures à encaisser ({items.length})
                        </h2>
                        <span className="text-xs text-slate-400">Sélectionnez une facture</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {items.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setSelectedId(item.id)}
                                className={cn(
                                    "w-full text-left px-5 py-4 flex items-center justify-between gap-3 transition",
                                    item.id === active.id ? "bg-emerald-50/70 border-l-4 border-l-[#003d3d]" : "hover:bg-slate-50"
                                )}
                            >
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-xs text-[#003d3d]">{item.numero}</span>
                                        <span className={cn(
                                            "px-2 py-0.5 rounded-full text-[10px] font-bold",
                                            item.statut === "PAYEE" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                                        )}>
                                            {item.statut === "PAYEE" ? "Payée & Lettrée" : "En attente"}
                                        </span>
                                    </div>
                                    <div className="font-bold text-sm text-slate-900 truncate mt-0.5">{item.client}</div>
                                    <div className="text-[11px] text-slate-400">
                                        Échéance {item.echeance} {item.ecritureLettrage ? `· ${item.ecritureLettrage}` : ""}
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="font-mono font-black text-sm text-slate-900">
                                        {item.montant.toLocaleString("fr-FR")} F
                                    </div>
                                    <span className="text-[11px] text-slate-400">{item.operateur}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Aperçu QR Code & Paiement 1-clic */}
                <div className="lg:col-span-6 space-y-4">
                    <QrCodePaymentCard
                        reference={active.numero}
                        montantFCFA={active.montant}
                        beneficiaire={active.client}
                        telephoneClient={active.telephone}
                        operateurInitial={active.operateur}
                        dejaPaye={active.statut === "PAYEE"}
                        onMarquerPaye={() => confirmerPaiement(active.id)}
                    />

                    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-xs space-y-2">
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                            <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
                            Schéma de lettrage automatique à réception du paiement
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3 font-mono space-y-1 text-[11px]">
                            <div className="flex justify-between">
                                <span>Débit 582100 (Wave Business / Mobile Money)</span>
                                <span className="font-bold text-emerald-700">{active.montant.toLocaleString("fr-FR")} F</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Crédit 411100 ({active.client})</span>
                                <span className="font-bold text-slate-800">{active.montant.toLocaleString("fr-FR")} F</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
