"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, f, json } from "@/components/secteur-public/outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Mvt = { id: string; date: string; sens: string; libelle: string; montant: number; mode: string; piece: string | null };
type Donnees = {
  mouvements: Mvt[]; regime: string; activite: string; smt: boolean; sources: string[];
  synthese: { parMois: { mois: number; recettes: number; achats: number; solde: number; cumul: number }[]; recettes: number; achats: number; solde: number };
  cgu: { taux: number; montant: number; parTrimestre: number; seuil: number; eligibilite: { eligible: boolean; motifs: string[] }; alerte: { projection: number; niveau: string; message: string } };
};
const MOIS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
const MODES = { ESPECES: "Espèces", MOBILE: "Mobile money", BANQUE: "Banque", CHEQUE: "Chèque" } as const;

// Entreprenant et petites entreprises individuelles : registre des recettes et des achats, CGU, seuils.
export function Entreprenant({ clientId, exercice }: { clientId: string; exercice: number }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [n, setN] = useState({ date: new Date().toISOString().slice(0, 10), sens: "RECETTE", libelle: "", montant: "", mode: "ESPECES", piece: "" });
  const charger = useCallback(() => json(`/api/formes/entreprenant?clientId=${clientId}&exercice=${exercice}`).then(setD).catch((e) => toast.error(e.message)), [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);
  const ajouter = async () => { try { await json("/api/formes/entreprenant", { method: "POST", body: JSON.stringify({ clientId, ...n, montant: Number(n.montant), piece: n.piece || null }) }); setN({ ...n, libelle: "", montant: "", piece: "" }); charger(); } catch (e) { toast.error((e as Error).message); } };
  const supprimer = async (m: Mvt) => { if (!(await confirmer("Supprimer cette ligne du registre ?"))) return; try { await json(`/api/formes/entreprenant?id=${m.id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;
  const couleur = { DEPASSE: "text-[#B91C1C]", PROJECTION_DEPASSE: "text-[#B91C1C]", PROCHE: "text-[#B45309]", OK: "" }[d.cgu.alerte.niveau] ?? "";
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Recettes {exercice} (TTC)</p><p className="text-xl font-bold">{f(d.synthese.recettes)} F</p><p className={`text-xs ${couleur}`}>Projection annuelle {f(d.cgu.alerte.projection)} F</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Achats</p><p className="text-xl font-bold">{f(d.synthese.achats)} F</p><p className="text-xs">Solde {f(d.synthese.solde)} F</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">CGU indicative ({d.activite === "SERVICES" ? "services" : "commerce"}, {Math.round(d.cgu.taux * 100)} %)</p><p className="text-xl font-bold">{f(d.cgu.montant)} F</p><p className="text-xs">soit {f(d.cgu.parTrimestre)} F par trimestre</p></div>
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Seuil de la CGU</p><p className="text-xl font-bold">{f(d.cgu.seuil)} F</p><p className="text-xs">{d.cgu.eligibilite.eligible ? "Éligible sur les recettes saisies" : "Non éligible"}</p></div>
      </div>
      {d.cgu.alerte.message && <p className={`flex items-center gap-1 text-sm font-semibold ${couleur}`}><AlertTriangle size={14} /> {d.cgu.alerte.message}</p>}
      {d.cgu.eligibilite.motifs.map((m) => <p key={m} className="flex items-center gap-1 text-sm text-[#B45309]"><AlertTriangle size={14} /> {m}</p>)}
      {d.regime !== "CGU" && d.cgu.eligibilite.eligible && <p className="text-sm text-muted-foreground">Le dossier n&apos;est pas au régime CGU : il peut y être placé depuis la fiche, si l&apos;exploitant n&apos;a pas opté pour le réel.</p>}
      <p className="text-xs text-muted-foreground">Système minimal de trésorerie : {d.smt ? "possible au vu des recettes" : "non, chiffre d'affaires au-dessus du seuil de l'AUDCIF"}. Sources : {d.sources.join(" · ")}. La CGU interdit de faire figurer la TVA sur les factures, établies toutes taxes comprises. Montants indicatifs : la loi de finances en vigueur fait foi.</p>

      <div className="apix-card overflow-x-auto p-5">
        <p className="mb-3 font-semibold">Trésorerie mois par mois</p>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2" />{MOIS.map((m) => <th key={m} className="p-2 text-right">{m}</th>)}</tr></thead>
          <tbody>{(["recettes", "achats", "cumul"] as const).map((k) => <tr key={k} className="border-b border-border"><td className="p-2 font-semibold">{{ recettes: "Recettes", achats: "Achats", cumul: "Solde cumulé" }[k]}</td>{d.synthese.parMois.map((m) => <td key={m.mois} className={`p-2 text-right ${k === "cumul" && m.cumul < 0 ? "text-[#B91C1C]" : ""}`}>{m[k] ? f(m[k]) : "·"}</td>)}</tr>)}</tbody></table>
      </div>

      <div className="apix-card space-y-2 p-5 text-sm">
        <p className="font-semibold">Ajouter au registre</p>
        <div className="flex flex-wrap gap-2">
          <input type="date" value={n.date} onChange={(e) => setN({ ...n, date: e.target.value })} className={champ} />
          <select value={n.sens} onChange={(e) => setN({ ...n, sens: e.target.value })} className={champ}><option value="RECETTE">Recette</option><option value="ACHAT">Achat</option></select>
          <input placeholder="Libellé (vente du jour, achat de marchandises…)" value={n.libelle} onChange={(e) => setN({ ...n, libelle: e.target.value })} className={`${champ} min-w-60 flex-1`} />
          <input placeholder="Montant TTC" value={n.montant} onChange={(e) => setN({ ...n, montant: e.target.value })} className={`${champ} w-36`} />
          <select value={n.mode} onChange={(e) => setN({ ...n, mode: e.target.value })} className={champ}>{Object.entries(MODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input placeholder="Pièce" value={n.piece} onChange={(e) => setN({ ...n, piece: e.target.value })} className={`${champ} w-28`} />
          <button onClick={ajouter} disabled={!n.libelle || !Number(n.montant)} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Ajouter</button>
        </div>
      </div>

      <div className="apix-card overflow-x-auto p-5">
        <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Livre des recettes et registre des achats</p><a href={`/api/formes/entreprenant?clientId=${clientId}&exercice=${exercice}&format=csv`} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Download size={13} /> Exporter (CSV)</a></div>
        <table className="w-full text-sm"><tbody>{d.mouvements.map((m) => <tr key={m.id} className="border-b border-border"><td className="p-2">{dateFr(m.date)}</td><td className="p-2">{m.sens === "RECETTE" ? "Recette" : "Achat"}</td><td className="p-2">{m.libelle}</td><td className="p-2">{MODES[m.mode as keyof typeof MODES] ?? m.mode}</td><td className="p-2">{m.piece ?? ""}</td><td className={`p-2 text-right font-semibold ${m.sens === "ACHAT" ? "text-[#B45309]" : ""}`}>{f(m.montant)} F</td><td className="p-2 text-right"><button onClick={() => supprimer(m)} aria-label="Supprimer"><Trash2 size={14} /></button></td></tr>)}</tbody></table>
        {!d.mouvements.length && <p className="text-sm text-muted-foreground">Registre vide pour {exercice}.</p>}
      </div>
    </div>
  );
}
