"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { appel, EnteteRH, Message } from "@/components/rh/ui";

type D = { referentiel: { code: string; libelle: string; domaine: string }[]; echelle: string[]; lignes: { userId: string; nom: string; competences: Record<string, number>; cibles: Record<string, number> }[]; couverture: Record<string, number> };
const TEINTES = ["bg-muted/40", "bg-sky-100", "bg-sky-200", "bg-sky-400 text-white", "bg-sky-700 text-white", "bg-sky-900 text-white"];

export default function MatriceCompetencesPage() {
  const [d, setD] = useState<D | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void appel<D>("/api/rh/competences").then((r) => (r.ok ? setD(r.data) : setMsg(r.data.error ?? "Chargement impossible."))); }, []);
  return (
    <main className="mx-auto max-w-7xl space-y-5 p-6">
      <EnteteRH titre="Matrice des compétences" sousTitre="Qui sait faire quoi, à quel niveau, et où le cabinet dépend d'une seule personne." />
      {msg && <Message texte={msg} type="erreur" />}
      {d && <>
        <p className="text-xs text-muted-foreground">{d.echelle.map((e, i) => `${i} = ${e}`).join(" · ")} · une flèche indique un niveau visé supérieur. Le niveau se renseigne dans le dossier de chaque collaborateur.</p>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="text-xs">
          <thead><tr><th className="sticky left-0 bg-card p-2 text-left">Collaborateur</th>{d.referentiel.map((c) => <th key={c.code} className="max-w-24 p-2 text-left align-bottom font-semibold" title={c.libelle}><span className="block text-muted-foreground">{c.domaine}</span>{c.libelle}</th>)}</tr></thead>
          <tbody>
            {d.lignes.map((l) => (
              <tr key={l.userId} className="border-t border-border">
                <td className="sticky left-0 whitespace-nowrap bg-card p-2 font-semibold"><Link href={`/rh/dossier/${l.userId}`} className="hover:underline">{l.nom}</Link></td>
                {d.referentiel.map((c) => { const n = l.competences[c.code] ?? 0, cible = l.cibles[c.code]; return <td key={c.code} title={`${d.echelle[n]}${cible != null ? ` → ${d.echelle[cible]}` : ""}`} className={`p-2 text-center ${TEINTES[Math.min(n, 5)]}`}>{n}{cible != null && cible > n ? ` ↗${cible}` : ""}</td>; })}
              </tr>
            ))}
            <tr className="border-t-2 border-border font-semibold"><td className="sticky left-0 bg-card p-2">Personnes autonomes</td>{d.referentiel.map((c) => <td key={c.code} className={`p-2 text-center ${d.couverture[c.code] <= 1 ? "text-red-700" : ""}`}>{d.couverture[c.code]}</td>)}</tr>
          </tbody>
        </table></div>
        <p className="text-xs text-muted-foreground">En rouge : compétence maîtrisée par une personne au plus (risque en cas d&apos;absence ou de départ).</p>
      </>}
    </main>
  );
}
