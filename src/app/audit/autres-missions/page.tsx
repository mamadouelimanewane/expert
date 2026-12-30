"use client";

import { useState } from "react";
import { Copy, FileText, Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { champ, dateFr, Pastille, SelecteurClient, Vide } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { jourIso, uid, useCollection } from "@/components/travail/collection";
import { proceduresModeles, trameRapport, TYPES, type Procedure, type TypeMission } from "@/lib/audit/missions-assurance";

type Mission = { type: TypeMission; objet: string; destinataire: string | null; periodeDebut: string | null; periodeFin: string | null; procedures: Procedure[] | null; conclusion: string | null; rapport: string | null; statut: string; updatedAt: string };
const STATUTS: Record<string, string> = { PREPARATION: "En préparation", REVUE: "En revue", EMIS: "Rapport émis" };

export default function AutresMissionsPage() {
  const { d, creer, maj, supprimer } = useCollection<Mission>("/api/audit/missions-assurance");
  const [n, setN] = useState({ clientId: "", type: "PROCEDURES_CONVENUES" as TypeMission, objet: "", destinataire: "", periodeDebut: "", periodeFin: "" });
  const [ouvert, setOuvert] = useState<string | null>(null);

  const ajouter = async () => {
    const id = await creer({ ...n, periodeDebut: n.periodeDebut || null, periodeFin: n.periodeFin || null, procedures: proceduresModeles(n.type) });
    if (id) { setOuvert(id); setN({ ...n, objet: "" }); }
  };
  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Autres missions d'assurance" description="Examen limité des comptes annuels ou intermédiaires, procédures convenues (très demandées par les bailleurs et les ONG) et attestations particulières : programme type, constats, puis trame de rapport à adapter. Les formulations définitives suivent les normes adoptées par l'ordre de votre pays." />
      <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-3">
        <SelecteurClient clients={d.clients} valeur={n.clientId} onChange={(clientId) => setN({ ...n, clientId })} />
        <label className="block text-sm font-medium">Type de mission<select className={champ} value={n.type} onChange={(e) => setN({ ...n, type: e.target.value as TypeMission })}>{(Object.keys(TYPES) as TypeMission[]).map((t) => <option key={t} value={t}>{TYPES[t].libelle} — {TYPES[t].norme}</option>)}</select></label>
        <label className="block text-sm font-medium">Destinataire du rapport<input className={champ} value={n.destinataire} onChange={(e) => setN({ ...n, destinataire: e.target.value })} placeholder="Bailleur, banque, conseil d'administration…" /></label>
        <label className="block text-sm font-medium md:col-span-2">Objet<input className={champ} value={n.objet} onChange={(e) => setN({ ...n, objet: e.target.value })} placeholder="Ex. l'état des dépenses du projet X au 31 décembre" /></label>
        <div className="grid grid-cols-2 gap-2"><label className="block text-sm font-medium">Du<input type="date" className={champ} value={n.periodeDebut} onChange={(e) => setN({ ...n, periodeDebut: e.target.value })} /></label><label className="block text-sm font-medium">Au<input type="date" className={champ} value={n.periodeFin} onChange={(e) => setN({ ...n, periodeFin: e.target.value })} /></label></div>
        <p className="text-xs text-muted-foreground md:col-span-2">{TYPES[n.type].assurance}</p>
        <button disabled={!n.clientId || n.objet.trim().length < 3} onClick={ajouter} className="apix-btn rounded-lg px-4 py-2 text-sm">Créer la mission</button>
      </div>
      {d.elements.length === 0 ? <Vide>Aucune mission.</Vide> : (
        <div className="space-y-3">{d.elements.map((m) => <Carte key={m.id} m={m} cabinet={d.cabinet} ouvert={ouvert === m.id} basculer={() => setOuvert(ouvert === m.id ? null : m.id)} enregistrer={(x) => maj(m.id, x, "Mission enregistrée.")} supprimer={() => supprimer(m.id, "Supprimer cette mission ?")} />)}</div>
      )}
    </div>
  );
}

function Carte({ m, cabinet, ouvert, basculer, enregistrer, supprimer }: { m: Mission & { id: string; client: string }; cabinet: string; ouvert: boolean; basculer: () => void; enregistrer: (x: object) => void; supprimer: () => void }) {
  const [proc, setProc] = useState<Procedure[]>(m.procedures ?? []);
  const [conclusion, setConclusion] = useState(m.conclusion ?? "");
  const [rapport, setRapport] = useState(m.rapport ?? "");
  const [statut, setStatut] = useState(m.statut);
  const majP = (i: number, x: Partial<Procedure>) => setProc(proc.map((p, j) => (j === i ? { ...p, ...x } : p)));
  const aucuneAssurance = m.type === "PROCEDURES_CONVENUES";
  return (
    <div className="apix-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={basculer} className="text-left"><span className="font-semibold">{TYPES[m.type].libelle} — {m.client}</span><span className="block text-xs text-muted-foreground">{m.objet} · {dateFr(m.periodeDebut)} au {dateFr(m.periodeFin)}</span></button>
        <div className="flex items-center gap-2"><Pastille ton={m.statut === "EMIS" ? "vert" : m.statut === "REVUE" ? "ambre" : "gris"}>{STATUTS[m.statut]}</Pastille><Pastille>{TYPES[m.type].norme}</Pastille><button onClick={supprimer} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
      </div>
      {ouvert && (
        <div className="mt-4 space-y-3">
          {proc.map((p, i) => (
            <div key={p.id} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[2fr_2fr_auto_auto] md:items-start">
              <textarea className={champ} rows={2} value={p.libelle} onChange={(e) => majP(i, { libelle: e.target.value })} />
              <textarea className={champ} rows={2} value={p.constat} onChange={(e) => majP(i, { constat: e.target.value })} placeholder={aucuneAssurance ? "Constat factuel (ce qui a été trouvé, sans appréciation)" : "Travaux réalisés et résultat"} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={p.exception} onChange={(e) => majP(i, { exception: e.target.checked })} />Exception</label>
              <button onClick={() => setProc(proc.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
            </div>
          ))}
          <button onClick={() => setProc([...proc, { id: uid(), libelle: "", constat: "", exception: false }])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter une procédure</button>
          {!aucuneAssurance && <label className="block text-sm font-medium">Conclusion<textarea className={champ} rows={3} value={conclusion} onChange={(e) => setConclusion(e.target.value)} placeholder="Laisser vide pour la formulation négative type" /></label>}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setRapport(trameRapport({ type: m.type, cabinet, client: m.client, objet: m.objet, destinataire: m.destinataire ?? "", debut: m.periodeDebut, fin: m.periodeFin, procedures: proc, conclusion, date: new Date() }))} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><FileText className="h-4 w-4" />Préparer la trame du rapport</button>
            {rapport && <button onClick={() => copier(rapport)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Copy className="h-4 w-4" />Copier</button>}
          </div>
          {rapport && <textarea className={`${champ} font-serif`} rows={18} value={rapport} onChange={(e) => setRapport(e.target.value)} />}
          {/\[\[[^\]]+\]\]/.test(rapport) && <p className="text-xs text-amber-700 dark:text-amber-300">Des mentions restent à compléter entre [[ ]].</p>}
          <div className="flex flex-wrap items-center gap-2">
            <select className="rounded-lg border border-border bg-background px-2 py-2 text-sm" value={statut} onChange={(e) => setStatut(e.target.value)}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <button onClick={() => { if (statut === "EMIS" && /\[\[[^\]]+\]\]/.test(rapport)) { window.alert("Complétez les mentions entre [[ ]] avant d'indiquer le rapport comme émis."); return; } enregistrer({ procedures: proc, conclusion, rapport, statut }); }} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer</button>
            <span className="text-xs text-muted-foreground">Dernière mise à jour {dateFr(jourIso(m.updatedAt))}</span>
          </div>
        </div>
      )}
    </div>
  );
}
