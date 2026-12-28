"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, f, json } from "@/components/secteur-public/outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Membre = { id: string; nom: string; qualite: string; ninea: string | null; quotePart: number; parts: number; valeurPart: number; partsLiberees: number; dateEntree: string | null; dateSortie: string | null };
type Donnees = { membres: Membre[]; capital: { parts: number; souscrit: number; libere: number; nonLibere: number; membres: number }; quoteParts: { total: number; ok: boolean; message: string } };

// Registre des membres : quote-part (GIE, sociétés de personnes, sociétés civiles) ou parts sociales (coopératives, SARL).
export function Membres({ clientId, mode, libelle }: { clientId: string; mode: "QUOTE_PART" | "PARTS"; libelle: string }) {
  const [d, setD] = useState<Donnees | null>(null);
  const vide = { nom: "", qualite: "PERSONNE_PHYSIQUE", ninea: "", quotePart: "", parts: "", valeurPart: "", partsLiberees: "", dateEntree: "" };
  const [n, setN] = useState(vide);
  const charger = useCallback(() => json(`/api/formes/membres?clientId=${clientId}`).then(setD).catch((e) => toast.error(e.message)), [clientId]);
  useEffect(() => { charger(); }, [charger]);
  const ajouter = async () => {
    try { await json("/api/formes/membres", { method: "POST", body: JSON.stringify({ clientId, nom: n.nom, qualite: n.qualite, ninea: n.ninea || null, quotePart: Number(n.quotePart) || 0, parts: Number(n.parts) || 0, valeurPart: Number(n.valeurPart) || 0, partsLiberees: Number(n.partsLiberees) || 0, dateEntree: n.dateEntree || null }) }); setN(vide); charger(); } catch (e) { toast.error((e as Error).message); }
  };
  const sortir = async (m: Membre) => { const d2 = prompt(`Date de sortie de ${m.nom} (AAAA-MM-JJ) :`, new Date().toISOString().slice(0, 10)); if (!d2) return; try { await json("/api/formes/membres", { method: "PATCH", body: JSON.stringify({ id: m.id, dateSortie: d2 }) }); charger(); } catch (e) { toast.error((e as Error).message); } };
  const supprimer = async (m: Membre) => { if (!(await confirmer(`Supprimer ${m.nom} du registre ? Préférez une date de sortie pour garder l'historique.`))) return; try { await json(`/api/formes/membres?id=${m.id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;
  const qp = mode === "QUOTE_PART";
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="apix-card p-4"><p className="text-xs text-muted-foreground">{libelle} actifs</p><p className="text-2xl font-bold">{d.capital.membres}</p></div>
        {qp ? <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Total des quotes-parts</p><p className={`text-2xl font-bold ${d.quoteParts.ok ? "text-[#15803D]" : "text-[#B91C1C]"}`}>{d.quoteParts.total} %</p></div>
          : <><div className="apix-card p-4"><p className="text-xs text-muted-foreground">Capital souscrit</p><p className="text-2xl font-bold">{f(d.capital.souscrit)} F</p><p className="text-xs">{d.capital.parts} parts</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Capital libéré</p><p className="text-2xl font-bold">{f(d.capital.libere)} F</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Reste à libérer</p><p className={`text-2xl font-bold ${d.capital.nonLibere ? "text-[#B45309]" : ""}`}>{f(d.capital.nonLibere)} F</p></div></>}
      </div>
      {qp && !d.quoteParts.ok && d.membres.length > 0 && <p className="flex items-center gap-1 text-sm text-[#B91C1C]"><AlertTriangle size={14} /> {d.quoteParts.message}</p>}
      <div className="apix-card overflow-x-auto p-5">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Nom</th><th className="p-2">Qualité</th><th className="p-2">NINEA</th>{qp ? <th className="p-2 text-right">Quote-part</th> : <><th className="p-2 text-right">Parts</th><th className="p-2 text-right">Valeur</th><th className="p-2 text-right">Libérées</th></>}<th className="p-2">Entrée</th><th className="p-2">Sortie</th><th className="p-2" /></tr></thead>
          <tbody>{d.membres.map((m) => <tr key={m.id} className={`border-b border-border ${m.dateSortie ? "text-muted-foreground" : ""}`}><td className="p-2 font-semibold">{m.nom}</td><td className="p-2">{m.qualite === "PERSONNE_MORALE" ? "Personne morale" : "Personne physique"}</td><td className="p-2">{m.ninea ?? "—"}</td>{qp ? <td className="p-2 text-right">{m.quotePart} %</td> : <><td className="p-2 text-right">{m.parts}</td><td className="p-2 text-right">{f(m.valeurPart)}</td><td className="p-2 text-right">{m.partsLiberees}</td></>}<td className="p-2">{dateFr(m.dateEntree)}</td><td className="p-2">{dateFr(m.dateSortie)}</td><td className="p-2 text-right">{!m.dateSortie && <button onClick={() => sortir(m)} className="mr-2 text-xs underline">Sortie</button>}<button onClick={() => supprimer(m)} aria-label="Supprimer"><Trash2 size={14} /></button></td></tr>)}</tbody>
        </table>
        {!d.membres.length && <p className="text-sm text-muted-foreground">Aucun membre inscrit.</p>}
      </div>
      <div className="apix-card space-y-2 p-5 text-sm">
        <p className="font-semibold">Inscrire un membre</p>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Nom ou raison sociale" value={n.nom} onChange={(e) => setN({ ...n, nom: e.target.value })} className={`${champ} min-w-60 flex-1`} />
          <select value={n.qualite} onChange={(e) => setN({ ...n, qualite: e.target.value })} className={champ}><option value="PERSONNE_PHYSIQUE">Personne physique</option><option value="PERSONNE_MORALE">Personne morale</option></select>
          <input placeholder="NINEA" value={n.ninea} onChange={(e) => setN({ ...n, ninea: e.target.value })} className={`${champ} w-36`} />
          {qp ? <input placeholder="Quote-part %" value={n.quotePart} onChange={(e) => setN({ ...n, quotePart: e.target.value })} className={`${champ} w-32`} />
            : <><input placeholder="Parts" value={n.parts} onChange={(e) => setN({ ...n, parts: e.target.value })} className={`${champ} w-24`} /><input placeholder="Valeur d'une part" value={n.valeurPart} onChange={(e) => setN({ ...n, valeurPart: e.target.value })} className={`${champ} w-36`} /><input placeholder="Parts libérées" value={n.partsLiberees} onChange={(e) => setN({ ...n, partsLiberees: e.target.value })} className={`${champ} w-32`} /></>}
          <label className="flex items-center gap-1">Entrée <input type="date" value={n.dateEntree} onChange={(e) => setN({ ...n, dateEntree: e.target.value })} className={champ} /></label>
        </div>
        <button onClick={ajouter} disabled={!n.nom} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Inscrire</button>
      </div>
    </div>
  );
}
