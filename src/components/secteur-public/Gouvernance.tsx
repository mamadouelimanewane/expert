"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Plus, Printer, Save, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, json } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";

type Fiche = { statutsConformes: boolean; dateMiseConformite: string | null; organeDeliberant: boolean; administrateursIndependants: number; representantsSalaries: number; comiteAudit: boolean; comiteRemuneration: boolean; commissaireAuxComptes: string | null; controleInterne: boolean; controleGestion: boolean; auditInterne: boolean; contratPerformance: boolean; notes: string | null };
type Reunion = { id: string; organe: string; date: string; objet: string; pvSigne: boolean };
type Donnees = { fiche: Fiche | null; reunions: Reunion[]; evaluation: { points: { cle: string; libelle: string; ok: boolean }[]; score: number; alertes: string[] }; programmeCac: { section: string; diligences: string[] }[]; source: string };

const VIDE: Fiche = { statutsConformes: false, dateMiseConformite: null, organeDeliberant: false, administrateursIndependants: 0, representantsSalaries: 0, comiteAudit: false, comiteRemuneration: false, commissaireAuxComptes: "", controleInterne: false, controleGestion: false, auditInterne: false, contratPerformance: false, notes: "" };
const ORGANES = { CONSEIL: "Organe délibérant", COMITE_AUDIT: "Comité d'audit", COMITE_REMUNERATION: "Comité des rémunérations", ASSEMBLEE: "Assemblée générale" } as const;
const CASES: [keyof Fiche, string][] = [["statutsConformes", "Statuts mis en conformité avec la loi 2022-08"], ["organeDeliberant", "Organe délibérant constitué"], ["comiteAudit", "Comité d'audit"], ["comiteRemuneration", "Comité des rémunérations"], ["controleInterne", "Contrôle interne"], ["controleGestion", "Contrôle de gestion"], ["auditInterne", "Audit interne"], ["contratPerformance", "Contrat de performance avec l'État"]];

export function Gouvernance({ clientId, exercice, nom }: { clientId: string; exercice: number; nom: string }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [fiche, setFiche] = useState<Fiche>(VIDE);
  const [r, setR] = useState({ organe: "CONSEIL", date: new Date().toISOString().slice(0, 10), objet: "", pvSigne: false });
  const [voirProgramme, setVoirProgramme] = useState(false);
  const charger = useCallback(() => json(`/api/secteur-public/gouvernance?clientId=${clientId}&exercice=${exercice}`).then((x: Donnees) => { setD(x); setFiche({ ...VIDE, ...(x.fiche ?? {}), dateMiseConformite: x.fiche?.dateMiseConformite?.slice(0, 10) ?? null }); }).catch((e) => toast.error(e.message)), [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = async () => { try { await json("/api/secteur-public/gouvernance", { method: "PUT", body: JSON.stringify({ clientId, ...fiche }) }); toast.success("Fiche de gouvernance enregistrée"); charger(); } catch (e) { toast.error((e as Error).message); } };
  const ajouterReunion = async () => { try { await json("/api/secteur-public/reunions", { method: "POST", body: JSON.stringify({ clientId, ...r }) }); setR({ ...r, objet: "" }); charger(); } catch (e) { toast.error((e as Error).message); } };
  const basculerPv = async (x: Reunion) => { try { await json("/api/secteur-public/reunions", { method: "PATCH", body: JSON.stringify({ id: x.id, pvSigne: !x.pvSigne }) }); charger(); } catch (e) { toast.error((e as Error).message); } };
  if (!d) return <LoadingState />;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="apix-card space-y-3 p-5 lg:col-span-2">
        <p className="font-semibold">Fiche de gouvernance</p>
        <div className="grid gap-2 sm:grid-cols-2">{CASES.map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(fiche[k])} onChange={(e) => setFiche({ ...fiche, [k]: e.target.checked })} /> {l}</label>)}</div>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <label>Date de mise en conformité des statuts<input type="date" value={fiche.dateMiseConformite ?? ""} onChange={(e) => setFiche({ ...fiche, dateMiseConformite: e.target.value || null })} className={`${champ} mt-1 block w-full`} /></label>
          <label>Commissaire aux comptes<input value={fiche.commissaireAuxComptes ?? ""} onChange={(e) => setFiche({ ...fiche, commissaireAuxComptes: e.target.value })} className={`${champ} mt-1 block w-full`} /></label>
          <label>Administrateurs indépendants<input type="number" min={0} value={fiche.administrateursIndependants} onChange={(e) => setFiche({ ...fiche, administrateursIndependants: Number(e.target.value) || 0 })} className={`${champ} mt-1 block w-full`} /></label>
          <label>Représentants des salariés<input type="number" min={0} value={fiche.representantsSalaries} onChange={(e) => setFiche({ ...fiche, representantsSalaries: Number(e.target.value) || 0 })} className={`${champ} mt-1 block w-full`} /></label>
        </div>
        <textarea placeholder="Notes (texte de création, tutelle technique et financière, observations)" value={fiche.notes ?? ""} onChange={(e) => setFiche({ ...fiche, notes: e.target.value })} className={`${champ} w-full`} rows={3} />
        <button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-1"><Save size={14} /> Enregistrer</button>
      </div>

      <div className="apix-card space-y-3 p-5">
        <p className="font-semibold">Conformité · {d.evaluation.score} %</p>
        <ul className="space-y-1 text-sm">{d.evaluation.points.map((p) => <li key={p.cle} className="flex items-start gap-2">{p.ok ? <Check size={15} className="mt-0.5 shrink-0 text-[#15803D]" /> : <X size={15} className="mt-0.5 shrink-0 text-[#B91C1C]" />} {p.libelle}</li>)}</ul>
        {d.evaluation.alertes.map((a) => <p key={a} className="flex items-start gap-1 text-xs text-[#B45309]"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {a}</p>)}
        <p className="text-xs text-muted-foreground">Référence : {d.source}. Le texte de création et les statuts de l'entité font foi.</p>
      </div>

      <div className="apix-card overflow-x-auto p-5 lg:col-span-3">
        <p className="mb-3 font-semibold">Réunions des organes</p>
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          <select value={r.organe} onChange={(e) => setR({ ...r, organe: e.target.value })} className={champ}>{Object.entries(ORGANES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input type="date" value={r.date} onChange={(e) => setR({ ...r, date: e.target.value })} className={champ} />
          <input placeholder="Objet (arrêté des comptes, budget, plan d'audit…)" value={r.objet} onChange={(e) => setR({ ...r, objet: e.target.value })} className={`${champ} min-w-72 flex-1`} />
          <label className="flex items-center gap-1"><input type="checkbox" checked={r.pvSigne} onChange={(e) => setR({ ...r, pvSigne: e.target.checked })} /> PV signé</label>
          <button onClick={ajouterReunion} disabled={!r.objet} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Ajouter</button>
        </div>
        <table className="w-full text-sm"><tbody>{d.reunions.map((x) => <tr key={x.id} className="border-b border-border"><td className="p-2">{dateFr(x.date)}</td><td className="p-2">{ORGANES[x.organe as keyof typeof ORGANES] ?? x.organe}</td><td className="p-2">{x.objet}</td><td className="p-2 text-right"><button onClick={() => basculerPv(x)} className={`rounded-lg border px-2 py-1 text-xs ${x.pvSigne ? "border-[#15803D] text-[#15803D]" : "border-[#B45309] text-[#B45309]"}`}>{x.pvSigne ? "PV signé" : "PV à signer"}</button></td></tr>)}</tbody></table>
        {!d.reunions.length && <p className="text-sm text-muted-foreground">Aucune réunion enregistrée.</p>}
      </div>

      <div className="apix-card p-5 lg:col-span-3">
        <div className="flex items-center justify-between"><p className="font-semibold">Programme du commissaire aux comptes · points propres aux entités publiques</p>
          <div className="flex gap-2"><button onClick={() => setVoirProgramme(!voirProgramme)} className="rounded-lg border border-border px-3 py-1.5 text-xs">{voirProgramme ? "Masquer" : "Afficher"}</button>{voirProgramme && <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer size={13} /> Imprimer</button>}</div></div>
        {voirProgramme && <div className="mt-3 space-y-3 text-sm"><p className="text-xs text-muted-foreground">{nom} · à ajouter au programme d'audit habituel. À adapter au texte de création et aux normes applicables.</p>{d.programmeCac.map((s) => <div key={s.section}><p className="font-semibold">{s.section}</p><ul className="ml-5 list-disc">{s.diligences.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>}
      </div>
    </div>
  );
}
