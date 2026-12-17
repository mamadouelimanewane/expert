"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Layers, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ETENDUES, instructions, type Composante, type ComposantePlanifiee, type Referentiel } from "@/lib/audit/isa600";

// ─────────────────────────────────────────────────────────────────────────────
// Audit de groupe (ISA 600 révisée) : composantes significatives, seuils de
// composante, étendue des travaux et instructions aux auditeurs de composante.
// ─────────────────────────────────────────────────────────────────────────────

type Groupe = { id: string; nom: string; composantes: Composante[] };
type Resultat = { id: string | null; seuilGroupe: number; plan: ComposantePlanifiee[]; couverture: number; alertes: string[]; seuilAnomaliesNegligeables: number };
const f = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("fr-FR"));
const vide = (): Composante => ({ nom: "", chiffreAffaires: 0, totalActif: 0, resultat: 0, risqueSignificatif: false });

export default function AuditGroupePage() {
  const [groupes, setGroupes] = useState<Groupe[]>([]);
  const [nom, setNom] = useState("");
  const [exercice, setExercice] = useState(String(new Date().getFullYear() - 1));
  const [referentiel, setReferentiel] = useState<Referentiel>("CA");
  const [seuil, setSeuil] = useState("");
  const [composantes, setComposantes] = useState<Composante[]>([vide(), vide()]);
  const [res, setRes] = useState<Resultat | null>(null);
  const [idPlan, setIdPlan] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => { fetch("/api/audit/groupe").then((r) => r.json()).then((d) => setGroupes(d.groupes ?? [])).catch(() => {}); }, []);

  const maj = (i: number, champ: keyof Composante, v: string | boolean) =>
    setComposantes((cs) => cs.map((c, k) => (k === i ? { ...c, [champ]: typeof v === "boolean" || champ === "nom" || champ === "pays" ? v : Number(String(v).replace(/[^\d-]/g, "")) || 0 } : c)));

  const calculer = async (enregistrer: boolean) => {
    setOccupe(true);
    try {
      const r = await fetch("/api/audit/groupe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: idPlan, nom, exercice, referentiel, seuilGroupe: Number(seuil) || undefined, composantes, enregistrer }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      setRes(d); if (!seuil) setSeuil(String(d.seuilGroupe));
      if (d.id) { setIdPlan(d.id); toast.success("Plan enregistré"); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  const importer = (g: Groupe) => { setNom(g.nom); setComposantes(g.composantes.length ? g.composantes : [vide(), vide()]); setRes(null); setIdPlan(null); };
  const groupeInfo = useMemo(() => ({ nom: nom || "Groupe", exercice, seuilGroupe: res?.seuilGroupe ?? 0, seuilNegligeable: res?.seuilAnomaliesNegligeables ?? 0 }), [nom, exercice, res]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Layers className="h-6 w-6" /> Audit de groupe (ISA 600)</h1>
        <p className="page-subtitle">Seuil du groupe, composantes significatives, seuils de composante, étendue des travaux et instructions aux auditeurs des filiales. Les repères proposés restent à valider par l&apos;associé signataire.</p>
      </div>

      <div className="apix-card space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 text-sm">Groupe<br /><input value={nom} onChange={(e) => setNom(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" /></label>
          <label className="text-sm">Exercice<br /><input value={exercice} onChange={(e) => setExercice(e.target.value)} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
          <label className="text-sm">Référentiel<br /><select value={referentiel} onChange={(e) => setReferentiel(e.target.value as Referentiel)} className="mt-1 rounded-lg border bg-background px-3 py-2"><option value="CA">Chiffre d&apos;affaires</option><option value="ACTIF">Total actif</option><option value="RESULTAT">Résultat avant impôt</option></select></label>
          <label className="text-sm">Seuil du groupe (FCFA)<br /><input value={seuil} onChange={(e) => setSeuil(e.target.value.replace(/\D/g, ""))} placeholder="proposé" className="mt-1 w-40 rounded-lg border bg-background px-3 py-2" /></label>
          {groupes.length > 0 && <label className="text-sm">Reprendre d&apos;une consolidation<br /><select onChange={(e) => { const g = groupes.find((x) => x.id === e.target.value); if (g) importer(g); }} className="mt-1 rounded-lg border bg-background px-3 py-2" defaultValue=""><option value="" disabled>Choisir…</option>{groupes.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}</select></label>}
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th>Composante</th><th>Pays</th><th>CA</th><th>Total actif</th><th>Résultat</th><th>Risque spécifique</th><th /></tr></thead>
          <tbody>
            {composantes.map((c, i) => (
              <tr key={i}>
                <td className="py-1 pr-2"><input value={c.nom} onChange={(e) => maj(i, "nom", e.target.value)} className="w-full rounded border bg-background px-2 py-1" /></td>
                <td className="pr-2"><input value={c.pays ?? ""} onChange={(e) => maj(i, "pays", e.target.value)} className="w-24 rounded border bg-background px-2 py-1" /></td>
                {(["chiffreAffaires", "totalActif", "resultat"] as const).map((k) => <td key={k} className="pr-2"><input value={c[k] ? f(c[k]) : ""} onChange={(e) => maj(i, k, e.target.value)} className="w-36 rounded border bg-background px-2 py-1 text-right" /></td>)}
                <td className="text-center"><input type="checkbox" checked={!!c.risqueSignificatif} onChange={(e) => maj(i, "risqueSignificatif", e.target.checked)} /></td>
                <td><button onClick={() => setComposantes((cs) => cs.filter((_, k) => k !== i))} className="p-1 text-muted-foreground"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2">
          <button onClick={() => setComposantes((c) => [...c, vide()])} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Plus className="h-4 w-4" />Composante</button>
          <button onClick={() => calculer(false)} disabled={occupe} className="apix-btn-primary flex items-center gap-2">{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Calculer le plan</button>
          {res && <button onClick={() => calculer(true)} disabled={occupe} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Save className="h-4 w-4" />Enregistrer</button>}
        </div>
      </div>

      {res && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Seuil du groupe</p><p className="text-xl font-bold">{f(res.seuilGroupe)} FCFA</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Couverture par audits complets</p><p className="text-xl font-bold">{res.couverture} %</p></div>
            <div className="apix-card p-4"><p className="text-xs text-muted-foreground">Anomalies à remonter au-delà de</p><p className="text-xl font-bold">{f(res.seuilAnomaliesNegligeables)} FCFA</p></div>
          </div>
          {res.alertes.map((a) => <p key={a} className="rounded-lg bg-amber-50 p-3 text-sm text-[#92400E]">{a}</p>)}
          <div className="apix-card overflow-x-auto p-4">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th>Composante</th><th className="text-right">Part</th><th>Significative</th><th className="text-right">Seuil composante</th><th className="text-right">Seuil de travail</th><th>Étendue</th><th /></tr></thead>
              <tbody>
                {res.plan.map((c) => (
                  <tr key={c.nom} className="border-t align-top">
                    <td className="py-2 font-medium">{c.nom}<div className="text-xs text-muted-foreground">{c.motif}</div></td>
                    <td className="text-right">{c.part} %</td>
                    <td><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", c.significative ? "bg-red-100 text-[#991B1B]" : "bg-muted")}>{c.significative ? "Oui" : "Non"}</span></td>
                    <td className="text-right">{f(c.seuilComposante)}</td><td className="text-right">{f(c.seuilTravail)}</td>
                    <td className="text-xs">{ETENDUES[c.etendue]}</td>
                    <td>{c.significative && <button title="Copier les instructions" onClick={() => { navigator.clipboard.writeText(instructions(c, groupeInfo)).then(() => toast.success("Instructions copiées")).catch(() => {}); }} className="rounded p-1 hover:bg-muted"><Copy className="h-4 w-4" /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
