"use client";

import { useEffect, useState } from "react";
import { appel, bouton, EnteteRH, fcfa, Message } from "@/components/rh/ui";

type Ligne = { userId: string; nom: string; tauxActuel: number | null; calcule: { coutAnnuel: number; coutHoraire: number; mois: number } | null; tauxVente: number | null };

export default function CoutsHorairesPage() {
  const [d, setD] = useState<{ heuresAnnuelles: number; lignes: Ligne[] } | null>(null);
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const charger = async () => {
    const r = await appel<{ heuresAnnuelles: number; lignes: Ligne[] }>("/api/rh/couts");
    if (!r.ok) { setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); return; }
    setD(r.data); setChoix(new Set(r.data.lignes.filter((l) => l.calcule && l.calcule.coutHoraire !== l.tauxActuel).map((l) => l.userId)));
  };
  useEffect(() => { void charger(); }, []);
  const appliquer = async () => {
    const maj = (d?.lignes ?? []).filter((l) => choix.has(l.userId) && l.calcule).map((l) => ({ userId: l.userId, coutHoraire: l.calcule!.coutHoraire }));
    const r = await appel<{ misAJour: number }>("/api/rh/couts", "POST", { maj });
    setMsg(r.ok ? { t: `${r.data.misAJour} taux de coût mis à jour : la rentabilité des missions les utilise désormais.`, type: "ok" } : { t: r.data.error ?? "Mise à jour impossible.", type: "erreur" });
    void charger();
  };
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <EnteteRH titre="Coûts horaires réels" sousTitre="Coût complet de chaque collaborateur (brut + charges patronales des derniers bulletins, annualisé) divisé par les heures disponibles." />
      {msg && <Message texte={msg.t} type={msg.type} />}
      {d && <>
        <p className="text-sm text-muted-foreground">Base : {d.heuresAnnuelles.toLocaleString("fr-FR")} heures disponibles par an (modifiable dans les paramètres). Sans bulletin dans le dossier interne, le coût ne peut pas être calculé.</p>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3" /><th className="p-3">Collaborateur</th><th className="p-3 text-right">Coût annuel</th><th className="p-3 text-right">Coût horaire calculé</th><th className="p-3 text-right">Taux de coût actuel</th><th className="p-3 text-right">Taux de vente</th><th className="p-3 text-right">Marge horaire</th></tr></thead>
          <tbody>{d.lignes.map((l) => (
            <tr key={l.userId} className="border-t border-border">
              <td className="p-3"><input type="checkbox" disabled={!l.calcule} checked={choix.has(l.userId)} onChange={(e) => { const s = new Set(choix); if (e.target.checked) s.add(l.userId); else s.delete(l.userId); setChoix(s); }} /></td>
              <td className="p-3 font-semibold">{l.nom}</td>
              <td className="p-3 text-right tabular-nums">{l.calcule ? fcfa(l.calcule.coutAnnuel) : "—"}{l.calcule ? <span className="block text-xs text-muted-foreground">sur {l.calcule.mois} bulletin(s)</span> : null}</td>
              <td className="p-3 text-right font-semibold tabular-nums">{l.calcule ? fcfa(l.calcule.coutHoraire) : "—"}</td>
              <td className="p-3 text-right tabular-nums">{fcfa(l.tauxActuel)}</td>
              <td className="p-3 text-right tabular-nums">{fcfa(l.tauxVente)}</td>
              <td className={`p-3 text-right tabular-nums ${l.tauxVente && l.calcule && l.tauxVente < l.calcule.coutHoraire ? "text-red-700" : ""}`}>{l.tauxVente && l.calcule ? fcfa(l.tauxVente - l.calcule.coutHoraire) : "—"}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <button className={bouton} disabled={!choix.size} onClick={() => void appliquer()}>Appliquer les coûts cochés ({choix.size})</button>
      </>}
    </main>
  );
}
