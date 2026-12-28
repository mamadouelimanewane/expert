"use client";

import { useEffect, useState } from "react";
import { FileCheck2, Loader2, Send } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Resultat } from "@/lib/agents/pointage";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Agent de pointage : un échantillon d'écritures (clés au-dessus du seuil,
// puis tirage systématique) rapproché des pièces lues dans la GED.
// Les écritures non justifiées deviennent des demandes au client en un clic.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Reponse = { exercice: string; client: string; synthese: { population: number; echantillon: number; seuil: number; montantPopulation: number; montantEchantillon: number; justifiees: number; ecarts: number; nonJustifiees: number; piecesLues: number }; resultats: Resultat[] };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const STATUTS = { JUSTIFIEE: ["Justifiée", "bg-emerald-100 text-[#065F46]"], ECART: ["Écart", "bg-amber-100 text-[#92400E]"], NON_JUSTIFIEE: ["Sans pièce", "bg-red-100 text-[#991B1B]"] } as const;

export default function PointagePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(String(new Date().getFullYear()));
  const [seuil, setSeuil] = useState("500000");
  const [taille, setTaille] = useState("40");
  const [res, setRes] = useState<Reponse | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const lancer = async () => {
    setOccupe("agent");
    try {
      const r = await fetch("/api/agents/pointage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, exercice, seuil: Number(seuil), taille: Number(taille) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      setRes(d);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const demander = async () => {
    if (!res) return;
    const liste = res.resultats.filter((r) => r.statut === "NON_JUSTIFIEE").map((r) => ({ libelle: r.ecriture.libelle, date: r.ecriture.date, montant: r.ecriture.montant }));
    setOccupe("demandes");
    try {
      const r = await fetch("/api/agents/pointage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, demander: liste }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success(`${d.creees} demande(s) créée(s) en brouillon dans « Demandes aux clients »`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const s = res?.synthese;
  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><FileCheck2 className="h-6 w-6" /> Agent de pointage</h1>
        <p className="page-subtitle">Chaque écriture de l&apos;échantillon est rapprochée de la pièce lue dans la GED (montant, date, tiers). Ce qui manque se réclame au client en un clic.</p>
      </div>
      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br /><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
        <label className="text-sm">Exercice<br /><input value={exercice} onChange={(e) => setExercice(e.target.value)} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
        <label className="text-sm">Éléments clés au-delà de (FCFA)<br /><input value={seuil} onChange={(e) => setSeuil(e.target.value.replace(/\D/g, ""))} className="mt-1 w-36 rounded-lg border bg-background px-3 py-2" /></label>
        <label className="text-sm">Taille de l&apos;échantillon<br /><input value={taille} onChange={(e) => setTaille(e.target.value.replace(/\D/g, ""))} className="mt-1 w-20 rounded-lg border bg-background px-3 py-2" /></label>
        <button onClick={lancer} disabled={!clientId || !!occupe} className="apix-btn-primary flex items-center gap-2">{occupe === "agent" && <Loader2 className="h-4 w-4 animate-spin" />}Pointer l&apos;échantillon</button>
      </div>

      {s && (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Échantillon</p><p className="text-xl font-bold">{s.echantillon} / {s.population}</p><p className="text-xs text-muted-foreground">{s.montantPopulation ? Math.round((s.montantEchantillon / s.montantPopulation) * 100) : 0} % du montant</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Justifiées</p><p className="text-xl font-bold text-emerald-600">{s.justifiees}</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Avec écart</p><p className="text-xl font-bold text-amber-600">{s.ecarts}</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Sans pièce</p><p className="text-xl font-bold text-red-600">{s.nonJustifiees}</p><p className="text-xs text-muted-foreground">{s.piecesLues} pièce(s) lue(s) dans la GED</p></div>
          </div>
          <div className="apix-card overflow-x-auto p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">Résultat du pointage</h2>
              {s.nonJustifiees > 0 && <button onClick={demander} disabled={!!occupe} className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">{occupe === "demandes" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Réclamer les {s.nonJustifiees} pièce(s) manquante(s)</button>}
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th>Date</th><th>Écriture</th><th>Comptes</th><th className="text-right">Montant</th><th>Résultat</th><th>Justification</th></tr></thead>
              <tbody>
                {res!.resultats.map((r) => {
                  const [lib, cls] = STATUTS[r.statut];
                  return (
                    <tr key={r.ecriture.id} className="border-t align-top">
                      <td className="py-2 whitespace-nowrap">{r.ecriture.date}</td><td className="py-2">{r.ecriture.libelle}</td>
                      <td className="py-2 whitespace-nowrap text-xs">{r.ecriture.debitCompte} / {r.ecriture.creditCompte}</td>
                      <td className="py-2 text-right">{f(r.ecriture.montant)}</td>
                      <td className="py-2"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span></td>
                      <td className="py-2 text-xs">{r.motif}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
