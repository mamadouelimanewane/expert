"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, f, json } from "@/components/secteur-public/outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Ligne = { nom: string; quotePart?: number; operations?: number; montant: number };
type Details = { lignes?: Ligne[]; reserve?: number; interets?: Ligne[]; ristournes?: Ligne[]; report?: number; parametres?: { reservePct: number; tauxInteretParts: number; ristournePct: number } };
type Donnees = { mode: string; resultatEcritures: { produits: number; charges: number; resultat: number }; enregistree: { resultat: number; details: Details; validee: boolean } | null };
type Membre = { id: string; nom: string; dateSortie: string | null };

// Affectation du résultat d'un exercice : quote-part (GIE, sociétés de personnes) ou ristournes (coopératives).
export function Affectation({ clientId, nom, exercice, role }: { clientId: string; nom: string; exercice: number; role: string }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [membres, setMembres] = useState<Membre[]>([]);
  const [resultat, setResultat] = useState("");
  const [p, setP] = useState({ reservePct: "20", tauxInteretParts: "0", ristournePct: "50" });
  const [ops, setOps] = useState<Record<string, string>>({});
  const charger = useCallback(() => {
    json(`/api/formes/affectation?clientId=${clientId}&exercice=${exercice}`).then((x: Donnees) => { setD(x); setResultat(String(x.enregistree?.resultat ?? x.resultatEcritures.resultat)); if (x.enregistree?.details.parametres) { const q = x.enregistree.details.parametres; setP({ reservePct: String(q.reservePct), tauxInteretParts: String(q.tauxInteretParts), ristournePct: String(q.ristournePct) }); } }).catch((e) => toast.error(e.message));
    json(`/api/formes/membres?clientId=${clientId}`).then((x) => setMembres(x.membres)).catch(() => {});
  }, [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);
  const enregistrer = async (valider: boolean) => {
    if (valider && !(await confirmer("Valider l'affectation ? Elle ne pourra plus être modifiée pour cet exercice."))) return;
    try {
      await json("/api/formes/affectation", { method: "POST", body: JSON.stringify({ clientId, exercice, resultat: Number(resultat) || 0, valider, ...(d?.mode === "RISTOURNE" ? { parametres: { reservePct: Number(p.reservePct) || 0, tauxInteretParts: Number(p.tauxInteretParts) || 0, ristournePct: Number(p.ristournePct) || 0 }, operations: Object.fromEntries(Object.entries(ops).map(([k, v]) => [k, Number(v) || 0])) } : {}) }) });
      toast.success(valider ? "Affectation validée" : "Calcul enregistré"); charger();
    } catch (e) { toast.error((e as Error).message); }
  };
  if (!d) return <LoadingState />;
  const e = d.enregistree;
  const verrou = !!e?.validee;
  return (
    <div className="space-y-6">
      <div className="apix-card space-y-3 p-5 text-sm print:hidden">
        <p className="font-semibold">{d.mode === "RISTOURNE" ? "Excédent de l'exercice" : "Résultat de l'exercice"} {exercice}</p>
        <p className="text-xs text-muted-foreground">D'après les écritures validées : produits {f(d.resultatEcritures.produits)} F, charges {f(d.resultatEcritures.charges)} F, résultat {f(d.resultatEcritures.resultat)} F. Corrigez si les comptes arrêtés diffèrent.</p>
        <input value={resultat} onChange={(x) => setResultat(x.target.value)} disabled={verrou} className={`${champ} w-48`} />
        {d.mode === "RISTOURNE" && <>
          <div className="flex flex-wrap gap-3">
            <label>Réserves (% de l'excédent)<input value={p.reservePct} onChange={(x) => setP({ ...p, reservePct: x.target.value })} disabled={verrou} className={`${champ} mt-1 block w-28`} /></label>
            <label>Intérêt aux parts libérées (%)<input value={p.tauxInteretParts} onChange={(x) => setP({ ...p, tauxInteretParts: x.target.value })} disabled={verrou} className={`${champ} mt-1 block w-28`} /></label>
            <label>Part du solde en ristournes (%)<input value={p.ristournePct} onChange={(x) => setP({ ...p, ristournePct: x.target.value })} disabled={verrou} className={`${champ} mt-1 block w-28`} /></label>
          </div>
          <p className="text-xs text-muted-foreground">Taux à reprendre des statuts et de la décision de l'assemblée générale. Saisissez le volume d'opérations de chaque coopérateur avec la coopérative (livraisons, achats) :</p>
          <div className="grid gap-2 sm:grid-cols-3">{membres.filter((m) => !m.dateSortie).map((m) => <label key={m.id} className="flex items-center justify-between gap-2">{m.nom}<input value={ops[m.id] ?? ""} onChange={(x) => setOps({ ...ops, [m.id]: x.target.value })} disabled={verrou} className={`${champ} w-32 py-1 text-right`} /></label>)}</div>
        </>}
        {!verrou && <div className="flex gap-2"><button onClick={() => enregistrer(false)} className="apix-btn-primary">Calculer</button>{e && (role === "ADMIN" || role === "EXPERT") && <button onClick={() => enregistrer(true)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm"><CheckCircle2 size={14} /> Valider</button>}</div>}
      </div>

      {e && <div className="apix-card overflow-x-auto p-5">
        <div className="flex items-center justify-between"><p className="font-semibold">{nom} · affectation du résultat {exercice}{verrou ? " · validée" : " · projet"}</p><button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs print:hidden"><Printer size={13} /> Imprimer</button></div>
        <p className="mb-3 text-sm">Résultat : {f(e.resultat)} F</p>
        {e.details.lignes && <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Membre</th><th className="p-2 text-right">Quote-part</th><th className="p-2 text-right">Part du résultat</th></tr></thead><tbody>{e.details.lignes.map((l) => <tr key={l.nom} className="border-b border-border"><td className="p-2">{l.nom}</td><td className="p-2 text-right">{l.quotePart} %</td><td className="p-2 text-right font-semibold">{f(l.montant)} F</td></tr>)}</tbody></table>}
        {e.details.ristournes && <div className="space-y-3 text-sm">
          <p>Réserves : <b>{f(e.details.reserve ?? 0)} F</b> · Report à nouveau : <b>{f(e.details.report ?? 0)} F</b></p>
          <table className="w-full"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Coopérateur</th><th className="p-2 text-right">Opérations</th><th className="p-2 text-right">Intérêt aux parts</th><th className="p-2 text-right">Ristourne</th><th className="p-2 text-right">Total</th></tr></thead>
            <tbody>{e.details.ristournes.map((r) => { const i = e.details.interets?.find((x) => x.nom === r.nom)?.montant ?? 0; return <tr key={r.nom} className="border-b border-border"><td className="p-2">{r.nom}</td><td className="p-2 text-right">{f(r.operations ?? 0)}</td><td className="p-2 text-right">{f(i)}</td><td className="p-2 text-right">{f(r.montant)}</td><td className="p-2 text-right font-semibold">{f(i + r.montant)} F</td></tr>; })}</tbody></table>
        </div>}
        <p className="mt-4 text-xs text-muted-foreground">{d.mode === "QUOTE_PART" ? "Chaque membre déclare sa part dans ses propres revenus, sauf option du groupement pour l'impôt sur les sociétés (CGI, art. 4)." : "Répartition selon les statuts et la décision de l'assemblée générale (Acte uniforme relatif au droit des sociétés coopératives)."}</p>
      </div>}
    </div>
  );
}
