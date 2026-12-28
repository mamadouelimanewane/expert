"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";

// Certificat d'utilisateur Cabinet 360, imprimable, quand les 10 parcours sont validés.
export function Certificat({ PARCOURS, DUREE_TOTALE_MINUTES }: { PARCOURS: { id: string; titre: string }[]; DUREE_TOTALE_MINUTES: number }) {
  const [d, setD] = useState<{ nom: string; certifieLe: string | null; meilleursScores: Record<string, number> } | null>(null);
  useEffect(() => { fetch("/api/academie").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  if (!d) return <LoadingState />;
  if (!d.certifieLe) return <div className="p-8 space-y-3"><p>Le certificat sera disponible quand les {PARCOURS.length} parcours seront validés.</p><Link href="/academie" className="underline">Retour à l&apos;Académie</Link></div>;
  const moyenne = Math.round(PARCOURS.reduce((s, p) => s + (d.meilleursScores[p.id] ?? 0), 0) / PARCOURS.length);
  return (
    <div className="min-h-screen bg-[#FFFFFF] p-8 text-[#18181B]">
      <style>{`@page { size: A4 landscape; margin: 12mm; } @media print { .no-print { display: none !important; } }`}</style>
      <div className="no-print mb-4 flex justify-between"><Link href="/academie" className="text-sm underline">← Académie</Link><button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-[#006B3F] px-4 py-2 text-sm font-bold text-[#FFFFFF]"><Printer size={15} /> Imprimer / PDF</button></div>
      <div className="mx-auto max-w-4xl rounded-2xl border-4 border-[#006B3F] p-12 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#006B3F]">Académie Cabinet 360</p>
        <h1 className="mt-6 font-serif text-4xl">Certificat d&apos;utilisateur</h1>
        <p className="mt-8 text-lg">décerné à</p>
        <p className="mt-2 text-3xl font-bold">{d.nom}</p>
        <p className="mx-auto mt-8 max-w-2xl text-base text-[#3F3F46]">pour avoir suivi les {PARCOURS.length} parcours de formation à Cabinet 360 (environ {Math.round(DUREE_TOTALE_MINUTES / 60)} heures) et validé chacun d&apos;eux, avec une moyenne de {moyenne} % aux évaluations.</p>
        <p className="mx-auto mt-6 max-w-2xl text-xs text-[#71717A]">{PARCOURS.map((p) => p.titre).join(" · ")}</p>
        <p className="mt-10 text-sm">Délivré le {new Date(d.certifieLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
    </div>
  );
}
