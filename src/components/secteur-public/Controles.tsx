"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";

const SOURCES = { CAC: "Commissaire aux comptes", CONTROLEUR_FINANCIER: "Contrôleur financier", CONTROLEUR_ETAT: "Contrôleur d'État", AUDIT_INTERNE: "Audit interne", CONTROLE_GESTION: "Contrôle de gestion", COUR_DES_COMPTES: "Cour des comptes", IGE: "Inspection générale d'État", AUTRE: "Autre organe" } as const;
const STATUTS = { OUVERTE: "Ouverte", EN_COURS: "En cours", MISE_EN_OEUVRE: "Mise en œuvre", ABANDONNEE: "Abandonnée" } as const;
type Reco = { id: string; source: string; exercice: number; dateEmission: string; constat: string; recommandation: string; responsable: string | null; echeance: string | null; statut: string; suivi: string | null };
type Synthese = { parSource: { source: string; libelle: string; total: number; ouvertes: number; enRetard: number }[]; total: number; ouvertes: number; enRetard: number; tauxMiseEnOeuvre: number };

// Tous les organes de contrôle au même endroit, et le suivi de leurs recommandations.
export function Controles({ clientId, exercice }: { clientId: string; exercice: number }) {
  const [d, setD] = useState<{ recommandations: Reco[]; synthese: Synthese } | null>(null);
  const [n, setN] = useState({ source: "CAC", dateEmission: new Date().toISOString().slice(0, 10), constat: "", recommandation: "", responsable: "", echeance: "" });
  const [filtre, setFiltre] = useState("");
  const charger = useCallback(() => json(`/api/secteur-public/recommandations?clientId=${clientId}`).then(setD).catch((e) => toast.error(e.message)), [clientId]);
  useEffect(() => { charger(); }, [charger]);
  const ajouter = async () => { try { await json("/api/secteur-public/recommandations", { method: "POST", body: JSON.stringify({ clientId, exercice, ...n, responsable: n.responsable || null, echeance: n.echeance || null }) }); setN({ ...n, constat: "", recommandation: "", responsable: "", echeance: "" }); charger(); toast.success("Recommandation ajoutée"); } catch (e) { toast.error((e as Error).message); } };
  const maj = async (id: string, data: Partial<Reco>) => { try { await json(`/api/secteur-public/recommandations/${id}`, { method: "PATCH", body: JSON.stringify(data) }); charger(); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;
  const auj = new Date();
  const liste = d.recommandations.filter((r) => !filtre || r.source === filtre);
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Recommandations", d.synthese.total], ["Ouvertes", d.synthese.ouvertes], ["En retard", d.synthese.enRetard], ["Taux de mise en œuvre", `${d.synthese.tauxMiseEnOeuvre} %`]].map(([l, v]) => <div key={l as string} className="apix-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className={`text-2xl font-bold ${l === "En retard" && Number(v) > 0 ? "text-[#B91C1C]" : ""}`}>{v}</p></div>)}
      </div>
      {d.synthese.parSource.length > 0 && <div className="flex flex-wrap gap-2 text-xs"><button onClick={() => setFiltre("")} className={`rounded-full border px-3 py-1 ${!filtre ? "bg-primary text-[#FFFFFF]" : "border-border"}`}>Tous les organes</button>{d.synthese.parSource.map((s) => <button key={s.source} onClick={() => setFiltre(s.source)} className={`rounded-full border px-3 py-1 ${filtre === s.source ? "bg-primary text-[#FFFFFF]" : "border-border"}`}>{s.libelle} · {s.ouvertes}/{s.total}{s.enRetard ? ` · ${s.enRetard} en retard` : ""}</button>)}</div>}

      <div className="apix-card space-y-2 p-5 text-sm">
        <p className="font-semibold">Nouvelle recommandation</p>
        <div className="flex flex-wrap gap-2"><select value={n.source} onChange={(e) => setN({ ...n, source: e.target.value })} className={champ}>{Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><input type="date" value={n.dateEmission} onChange={(e) => setN({ ...n, dateEmission: e.target.value })} className={champ} /><input placeholder="Responsable chez l'entité" value={n.responsable} onChange={(e) => setN({ ...n, responsable: e.target.value })} className={champ} /><label className="flex items-center gap-1">Échéance <input type="date" value={n.echeance} onChange={(e) => setN({ ...n, echeance: e.target.value })} className={champ} /></label></div>
        <textarea placeholder="Constat" value={n.constat} onChange={(e) => setN({ ...n, constat: e.target.value })} className={`${champ} w-full`} rows={2} />
        <textarea placeholder="Recommandation" value={n.recommandation} onChange={(e) => setN({ ...n, recommandation: e.target.value })} className={`${champ} w-full`} rows={2} />
        <button onClick={ajouter} disabled={!n.constat || !n.recommandation} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Ajouter</button>
      </div>

      <div className="apix-card overflow-x-auto p-5">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Organe</th><th className="p-2">Émise</th><th className="p-2">Constat et recommandation</th><th className="p-2">Responsable</th><th className="p-2">Échéance</th><th className="p-2">Statut</th><th className="p-2">Suivi</th></tr></thead>
          <tbody>{liste.map((r) => { const retard = (r.statut === "OUVERTE" || r.statut === "EN_COURS") && r.echeance && new Date(r.echeance) < auj; return (
            <tr key={r.id} className="border-b border-border align-top">
              <td className="p-2">{SOURCES[r.source as keyof typeof SOURCES] ?? r.source}</td><td className="p-2">{dateFr(r.dateEmission)}</td>
              <td className="p-2"><p className="text-xs text-muted-foreground">{r.constat}</p><p>{r.recommandation}</p></td>
              <td className="p-2">{r.responsable ?? "—"}</td><td className={`p-2 ${retard ? "font-semibold text-[#B91C1C]" : ""}`}>{dateFr(r.echeance)}{retard ? " · en retard" : ""}</td>
              <td className="p-2"><select value={r.statut} onChange={(e) => maj(r.id, { statut: e.target.value })} className={`${champ} py-1`}>{Object.entries(STATUTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
              <td className="p-2"><input defaultValue={r.suivi ?? ""} onBlur={(e) => e.target.value !== (r.suivi ?? "") && maj(r.id, { suivi: e.target.value })} placeholder="Point d'avancement" className={`${champ} w-48 py-1`} /></td>
            </tr>); })}</tbody>
        </table>
        {!liste.length && <p className="text-sm text-muted-foreground">Aucune recommandation.</p>}
      </div>
    </div>
  );
}
