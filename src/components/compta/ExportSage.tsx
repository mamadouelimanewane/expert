"use client";

import { useState } from "react";
import { champ } from "./commun";
import { COLONNES_SAGE } from "@/lib/compta/export-sage";

/** Export des écritures et des journaux vers Sage 100 (format paramétrable), en texte ou en Excel. */
export default function ExportSage({ clientId, exercice, journaux }: { clientId: string; exercice: number; journaux: { code: string; libelle: string }[] }) {
  const [o, setO] = useState({ journal: "", date: "JJMMAA", longueur: "", brouillons: false, entete: true });
  const url = (contenu: "ecritures" | "journaux", format: "txt" | "xlsx") => {
    const q = new URLSearchParams({ clientId, exercice: String(exercice), contenu, format, date: o.date, entete: o.entete ? "1" : "0" });
    if (o.journal) q.set("journal", o.journal);
    if (o.longueur) q.set("longueur", o.longueur);
    if (o.brouillons) q.set("brouillons", "1");
    return `/api/compta/export-sage?${q.toString()}`;
  };
  const bouton = "inline-block rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50";
  return (
    <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
      <h3 className="font-semibold">Export vers Sage 100 (écritures et journaux)</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label>Journal<br /><select className={champ} value={o.journal} onChange={(e) => setO({ ...o, journal: e.target.value })}><option value="">Tous les journaux</option>{journaux.map((j) => <option key={j.code} value={j.code}>{j.code} — {j.libelle}</option>)}</select></label>
        <label>Format des dates<br /><select className={champ} value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })}><option value="JJMMAA">JJMMAA (défaut Sage)</option><option value="JJ/MM/AAAA">JJ/MM/AAAA</option></select></label>
        <label>Longueur des comptes généraux<br /><input type="number" min={4} max={13} placeholder="inchangée" className={`${champ} w-28`} value={o.longueur} onChange={(e) => setO({ ...o, longueur: e.target.value })} /></label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={o.entete} onChange={(e) => setO({ ...o, entete: e.target.checked })} /> Ligne d&apos;en-tête</label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={o.brouillons} onChange={(e) => setO({ ...o, brouillons: e.target.checked })} /> Inclure les brouillons</label>
      </div>
      <div className="flex flex-wrap gap-2">
        <a className={`${bouton} bg-slate-800 text-white hover:bg-slate-700`} href={url("ecritures", "txt")}>Écritures {exercice} — texte (.txt)</a>
        <a className={bouton} href={url("ecritures", "xlsx")}>Écritures {exercice} — Excel</a>
        <a className={bouton} href={url("journaux", "txt")}>Journaux — texte (.txt)</a>
        <a className={bouton} href={url("journaux", "xlsx")}>Journaux — Excel</a>
      </div>
      <p className="text-xs text-slate-500">Format paramétrable de Sage 100 : texte séparé par des tabulations, encodé en Windows-1252 (« ANSI ») comme Sage le recommande, montants à virgule. Dans Sage, créez une fois un modèle d&apos;import « Écritures comptables » avec les colonnes dans cet ordre : {COLONNES_SAGE.join(", ")}. Le classeur Excel contient une feuille « Lisez-moi » avec la marche à suivre. Les comptes tiers sont exportés par leur code : ils doivent exister dans la société Sage.</p>
    </div>
  );
}
