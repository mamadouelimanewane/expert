"use client";

import { useEffect, useState } from "react";

type S = { id: string; exercice: number; periode: string; commentaire: string | null; createdAt: string; donnees: { mois: number; resultat: Record<string, number>; resultatN1: Record<string, number> | null; bilan: Record<string, number> } };
const f = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const LIGNES: [string, string][] = [["chiffreAffaires", "Chiffre d'affaires"], ["achatsConsommes", "Achats consommés"], ["servicesExterieurs", "Services extérieurs"], ["personnel", "Charges de personnel"], ["resultat", "Résultat"]];

/** Situations intermédiaires publiées par le cabinet, sur le portail du client. */
export function SituationsPortail({ token }: { token: string }) {
  const [liste, setListe] = useState<S[] | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => { fetch("/api/portal/situations", { headers: { "x-portal-token": token } }).then((r) => r.json()).then((d) => setListe(d.situations ?? [])).catch(() => setListe([])); }, [token]);
  if (!liste?.length) return null;
  const s = liste[i];
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
      <div className="flex flex-wrap justify-between gap-2 items-baseline">
        <h3 className="font-semibold text-sm">Situation à fin {new Date(`${s.periode}-01`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h3>
        {liste.length > 1 && <select className="text-xs border rounded px-1" value={i} onChange={(e) => setI(Number(e.target.value))}>{liste.map((x, j) => <option key={x.id} value={j}>{x.periode}</option>)}</select>}
      </div>
      <table className="w-full text-sm"><thead><tr className="text-left text-xs text-[#64748B]"><th /><th className="text-right">{s.exercice} ({s.donnees.mois} mois)</th>{s.donnees.resultatN1 && <th className="text-right">Même période {s.exercice - 1}</th>}</tr></thead>
        <tbody>{LIGNES.map(([k, l]) => <tr key={k} className={`border-t border-[#F1F5F9] ${k === "resultat" ? "font-semibold" : ""}`}><td>{l}</td><td className="text-right">{f(s.donnees.resultat[k] ?? 0)}</td>{s.donnees.resultatN1 && <td className="text-right text-[#64748B]">{f(s.donnees.resultatN1[k] ?? 0)}</td>}</tr>)}
          <tr className="border-t border-[#F1F5F9]"><td>Trésorerie</td><td className="text-right">{f((s.donnees.bilan.tresorerieActif ?? 0) - (s.donnees.bilan.tresoreriePassif ?? 0))}</td>{s.donnees.resultatN1 && <td />}</tr></tbody></table>
      {s.commentaire && <p className="text-sm bg-[#F8FAFC] rounded p-2 whitespace-pre-line">{s.commentaire}</p>}
      <p className="text-xs text-[#64748B]">Situation provisoire publiée par votre cabinet le {new Date(s.createdAt).toLocaleDateString("fr-FR")}.</p>
    </div>
  );
}
