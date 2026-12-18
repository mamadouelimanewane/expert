"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, Clock, GraduationCap, Users } from "lucide-react";

type Item = { id: string; numero: number; titre: string; couleur: string; pourQui: string; resume: string; lecons: number; minutes: number };
type Bilan = { parcours: { id: string; lecons: number; total: number; score: number | null; valide: boolean }[]; lecons: number; totalLecons: number; valides: number; totalParcours: number; pourcentage: number; certifie: boolean };

export function AccueilAcademie({ catalogue, nombreLecons, dureeMinutes }: { catalogue: Item[]; nombreLecons: number; dureeMinutes: number }) {
  const [bilan, setBilan] = useState<Bilan | null>(null);
  useEffect(() => { fetch("/api/academie").then((r) => r.json()).then((d) => setBilan(d.bilan ?? null)).catch(() => {}); }, []);
  const etat = (id: string) => bilan?.parcours.find((p) => p.id === id);

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title flex items-center gap-2"><GraduationCap /> Académie Cabinet 360</h1>
          <p className="page-subtitle">{catalogue.length} parcours, {nombreLecons} leçons, environ {Math.round(dureeMinutes / 60)} heures. Chaque leçon se termine par un exercice dans l&apos;application ; chaque parcours par un quiz (80 % pour le valider). Tous les parcours validés : le certificat d&apos;utilisateur Cabinet 360.</p>
        </div>
        <Link href="/academie/equipe" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Users size={16} /> Avancement de l&apos;équipe</Link>
      </div>

      {bilan && (
        <div className="apix-card p-5 flex flex-wrap items-center gap-6">
          <div className="flex-1 min-w-64">
            <p className="text-sm font-semibold">Mon avancement : {bilan.pourcentage} %</p>
            <div className="mt-2 h-3 rounded-full bg-muted"><div className="h-3 rounded-full bg-primary" style={{ width: `${bilan.pourcentage}%` }} /></div>
            <p className="mt-2 text-xs text-muted-foreground">{bilan.lecons} / {bilan.totalLecons} leçons · {bilan.valides} / {bilan.totalParcours} parcours validés</p>
          </div>
          {bilan.certifie ? (
            <Link href="/academie/certificat" className="apix-btn-primary inline-flex items-center gap-2"><Award size={16} /> Mon certificat</Link>
          ) : <p className="flex items-center gap-2 text-sm text-muted-foreground"><Award size={16} /> Certificat après validation des {bilan.totalParcours} parcours</p>}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {catalogue.map((p) => {
          const e = etat(p.id);
          return (
            <Link key={p.id} href={`/academie/${p.id}`} className="apix-card overflow-hidden hover:shadow-md transition">
              <div className="px-5 py-3 text-[#FFFFFF]" style={{ background: p.couleur }}>
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">Parcours {p.numero} · {p.pourQui}</p>
                <p className="text-lg font-bold">{p.titre}</p>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-sm text-muted-foreground">{p.resume}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="flex items-center gap-1"><Clock size={13} /> {p.minutes} min · {p.lecons} leçons</span>
                  {e && <span>{e.lecons}/{e.total} leçons faites</span>}
                  {e?.valide ? <span className="flex items-center gap-1 font-semibold text-[#065F46]"><CheckCircle2 size={13} /> Validé ({e.score} %)</span> : e?.score != null ? <span className="text-[#B45309]">Quiz : {e.score} %</span> : null}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
