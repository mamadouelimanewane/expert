"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Award, Users } from "lucide-react";

type Membre = { id: string; nom: string; role: string; derniereActivite: string | null; bilan: { parcours: { id: string; lecons: number; total: number; score: number | null; valide: boolean }[]; pourcentage: number; certifie: boolean; valides: number } };

export function EquipeAcademie({ PARCOURS }: { PARCOURS: { id: string; numero: number; titre: string }[] }) {
  const [equipe, setEquipe] = useState<Membre[] | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { fetch("/api/academie/equipe").then(async (r) => { const d = await r.json(); if (!r.ok) setErreur(d.error); else setEquipe(d.equipe); }).catch(() => setErreur("Erreur")); }, []);
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <Link href="/academie" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft size={14} /> Académie</Link>
      <h1 className="page-title flex items-center gap-2"><Users /> Avancement de l&apos;équipe</h1>
      {erreur && <p className="text-sm text-[#B91C1C]">{erreur}</p>}
      {equipe && (
        <div className="apix-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Collaborateur</th><th className="p-2">Avancement</th>{PARCOURS.map((p) => <th key={p.id} className="p-2 text-center" title={p.titre}>{p.numero}</th>)}<th className="p-2">Dernière activité</th></tr></thead>
            <tbody>{equipe.map((m) => (
              <tr key={m.id} className="border-b border-border">
                <td className="p-2"><p className="font-medium">{m.nom}</p><p className="text-xs text-muted-foreground">{m.role}</p></td>
                <td className="p-2"><div className="flex items-center gap-2"><div className="h-2 w-24 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${m.bilan.pourcentage}%` }} /></div><span className="text-xs">{m.bilan.pourcentage} %</span>{m.bilan.certifie && <Award size={14} className="text-[#B45309]" />}</div></td>
                {m.bilan.parcours.map((p) => <td key={p.id} className={`p-2 text-center text-xs ${p.valide ? "font-bold text-[#065F46]" : p.score != null ? "text-[#B45309]" : p.lecons ? "" : "text-muted-foreground"}`}>{p.valide ? "✓" : p.score != null ? `${p.score} %` : `${p.lecons}/${p.total}`}</td>)}
                <td className="p-2 text-xs">{m.derniereActivite ? new Date(m.derniereActivite).toLocaleDateString("fr-FR") : "—"}</td>
              </tr>))}</tbody>
          </table>
          <p className="p-3 text-xs text-muted-foreground">Colonnes 1 à {PARCOURS.length} : les parcours dans l&apos;ordre. ✓ validé, % = meilleur score au quiz, sinon leçons faites.</p>
        </div>
      )}
    </div>
  );
}
