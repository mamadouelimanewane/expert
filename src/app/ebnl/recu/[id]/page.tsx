"use client";

import { use, useEffect, useState } from "react";
import { LoadingState } from "@/components/ui/LoadingState";

type R = { don: { numero: number; date: string; donateur: string; nature: string; montant: number; devise: string; objet: string | null; affecte: boolean }; entite: { companyName: string | null; address: string | null; city: string | null; ninea: string | null } | null; deductible: boolean; error?: string };
const NATURE: Record<string, string> = { ESPECES: "espèces", VIREMENT: "virement", CHEQUE: "chèque", MOBILE: "mobile money", NATURE: "don en nature" };

// Reçu de don imprimable, émis au nom de l'association cliente.
export default function RecuPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [r, setR] = useState<R | null>(null);
  useEffect(() => { fetch(`/api/ebnl/dons/${id}`).then((x) => x.json()).then(setR).catch(() => {}); }, [id]);
  if (!r) return <LoadingState />;
  if (r.error) return <p className="p-8">{r.error}</p>;
  const e = r.entite;
  return (
    <div className="min-h-screen bg-[#FFFFFF] p-10 text-[#18181B]">
      <style>{`@page { size: A5; margin: 12mm; } @media print { .no-print { display:none !important; } }`}</style>
      <button onClick={() => window.print()} className="no-print mb-6 rounded-lg bg-[#006B3F] px-4 py-2 text-sm font-bold text-[#FFFFFF]">Imprimer</button>
      <div className="mx-auto max-w-xl rounded-xl border-2 border-[#18181B] p-8">
        <p className="text-lg font-bold">{e?.companyName}</p>
        <p className="text-sm text-[#52525B]">{[e?.address, e?.city].filter(Boolean).join(", ")}{e?.ninea ? ` · NINEA ${e.ninea}` : ""}</p>
        <h1 className="mt-6 text-2xl font-bold">Reçu de don n° {r.don.numero}</h1>
        <p className="mt-6">Nous attestons avoir reçu de <b>{r.don.donateur}</b>, le {new Date(r.don.date).toLocaleDateString("fr-FR")}, la somme de <b>{Math.round(r.don.montant).toLocaleString("fr-FR")} {r.don.devise}</b> ({NATURE[r.don.nature] ?? r.don.nature}){r.don.objet ? `, pour : ${r.don.objet}` : ""}.</p>
        <p className="mt-3">{r.don.affecte ? "Ce don est affecté à un projet déterminé." : "Ce don est destiné au fonctionnement général de l'entité."}</p>
        <p className="mt-3 text-sm">{r.deductible ? "L'entité est désignée par arrêté du ministre chargé des Finances : ce versement peut être admis en déduction dans les limites prévues par le Code général des impôts." : "Ce reçu atteste la réalité du don ; il n'ouvre pas droit à déduction fiscale."}</p>
        <p className="mt-10 text-sm">Fait à {e?.city ?? "………"}, le ………………… · Signature et cachet :</p>
      </div>
    </div>
  );
}
