"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { appel, champ, fcfa, Pastille, Tuile } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Scenario = { libelle: string; salaireBrutMensuel: number; dividendesAnnuels: number };
type Resultat = Scenario & { erreur: string | null; coutSalaireAnnuel?: number; netSalaireAnnuel?: number; cotisationsEtImpotSalaire?: number; impotSocietes?: number; dividendesVerses?: number; dividendesPlafonnes?: boolean; retenueDividendes?: number; netDirigeant?: number; prelevementsTotaux?: number; tauxPrelevement?: number; resteEnSociete?: number };

export default function RemunerationPage() {
  const [pays, setPays] = useState("SN");
  const [situation, setSituation] = useState({ maritalStatus: "MARIE", childrenCount: 2, isCadre: true });
  const [param, setParam] = useState({ benefice: 0, tauxIS: 0, tauxRetenueDividendes: 0 });
  const [sc, setSc] = useState<Scenario[]>([{ libelle: "Tout en salaire", salaireBrutMensuel: 0, dividendesAnnuels: 0 }, { libelle: "Salaire et dividendes", salaireBrutMensuel: 0, dividendesAnnuels: 0 }, { libelle: "Tout en dividendes", salaireBrutMensuel: 0, dividendesAnnuels: 0 }]);
  const [res, setRes] = useState<Resultat[] | null>(null);
  const [emb, setEmb] = useState({ brut: 0, transport: 0 });
  const [coutEmb, setCoutEmb] = useState<{ brut: number; net: number; chargesPatronales: number; coutMensuel: number; coutAnnuel: number; avertissements: string[] } | null>(null);

  const comparer = async () => {
    if (!param.tauxIS) return toast.error("Saisissez le taux d'impôt sur les sociétés applicable au client.");
    try { const r = await appel<{ resultats: Resultat[] }>("/api/conseil/remuneration", { method: "POST", body: JSON.stringify({ mode: "dirigeant", pays, situation, parametres: param, scenarios: sc }) }); setRes(r.resultats); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const embauche = async () => { try { setCoutEmb(await appel("/api/conseil/remuneration", { method: "POST", body: JSON.stringify({ mode: "embauche", pays, situation, brutMensuel: emb.brut, transport: emb.transport }) })); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const meilleur = res?.filter((r) => !r.erreur).sort((a, b) => (b.netDirigeant ?? 0) - (a.netDirigeant ?? 0))[0];

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Rémunération du dirigeant et coût d'embauche" description="Comparez salaire et dividendes pour un même bénéfice : coût pour la société, impôt sur les sociétés, retenue sur dividendes et net perçu. Le salaire est calculé par le moteur de paie (Sénégal, Côte d'Ivoire). Les taux d'impôt sur les sociétés et de retenue sur dividendes sont à saisir : vérifiez-les dans le code général des impôts en vigueur et selon le régime du client." />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-6">
        <label className="block text-sm font-medium">Pays<select className={champ} value={pays} onChange={(e) => setPays(e.target.value)}><option value="SN">Sénégal</option><option value="CI">Côte d&apos;Ivoire</option></select></label>
        <label className="block text-sm font-medium">Situation<select className={champ} value={situation.maritalStatus} onChange={(e) => setSituation({ ...situation, maritalStatus: e.target.value })}><option value="MARIE">Marié(e)</option><option value="CELIBATAIRE">Célibataire</option><option value="VEUF">Veuf(ve)</option><option value="DIVORCE">Divorcé(e)</option></select></label>
        <label className="block text-sm font-medium">Enfants<input type="number" min={0} className={champ} value={situation.childrenCount} onChange={(e) => setSituation({ ...situation, childrenCount: Number(e.target.value) })} /></label>
        <label className="flex items-end gap-1 pb-2 text-sm"><input type="checkbox" checked={situation.isCadre} onChange={(e) => setSituation({ ...situation, isCadre: e.target.checked })} />Cadre</label>
      </div>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="apix-card space-y-3 p-5">
          <p className="font-semibold">Salaire ou dividendes</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-sm font-medium">Bénéfice avant rémunération<input type="number" className={champ} value={param.benefice} onChange={(e) => setParam({ ...param, benefice: Number(e.target.value) })} /></label>
            <label className="block text-sm font-medium">Taux d&apos;IS (%)<input type="number" step="0.1" className={champ} value={param.tauxIS} onChange={(e) => setParam({ ...param, tauxIS: Number(e.target.value) })} /></label>
            <label className="block text-sm font-medium">Retenue sur dividendes (%)<input type="number" step="0.1" className={champ} value={param.tauxRetenueDividendes} onChange={(e) => setParam({ ...param, tauxRetenueDividendes: Number(e.target.value) })} /></label>
          </div>
          {sc.map((s, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
              <input className={champ} value={s.libelle} onChange={(e) => setSc(sc.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)))} />
              <label className="block text-xs">Salaire brut mensuel<input type="number" className={champ} value={s.salaireBrutMensuel} onChange={(e) => setSc(sc.map((x, j) => (j === i ? { ...x, salaireBrutMensuel: Number(e.target.value) } : x)))} /></label>
              <label className="block text-xs">Dividendes annuels<input type="number" className={champ} value={s.dividendesAnnuels} onChange={(e) => setSc(sc.map((x, j) => (j === i ? { ...x, dividendesAnnuels: Number(e.target.value) } : x)))} /></label>
              <button onClick={() => setSc(sc.filter((_, j) => j !== i))} className="pb-2" aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
            </div>
          ))}
          <div className="flex gap-2">{sc.length < 6 && <button onClick={() => setSc([...sc, { libelle: `Scénario ${sc.length + 1}`, salaireBrutMensuel: 0, dividendesAnnuels: 0 }])} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Plus className="h-4 w-4" />Scénario</button>}<button onClick={comparer} className="apix-btn rounded-lg px-4 py-1.5 text-sm">Comparer</button></div>
        </div>
        <div className="apix-card space-y-3 p-5">
          <p className="font-semibold">Coût complet d&apos;une embauche</p>
          <label className="block text-sm font-medium">Salaire brut mensuel<input type="number" className={champ} value={emb.brut} onChange={(e) => setEmb({ ...emb, brut: Number(e.target.value) })} /></label>
          <label className="block text-sm font-medium">Indemnité de transport<input type="number" className={champ} value={emb.transport} onChange={(e) => setEmb({ ...emb, transport: Number(e.target.value) })} /></label>
          <button onClick={embauche} className="apix-btn rounded-lg px-4 py-1.5 text-sm">Calculer</button>
          {coutEmb && <div className="grid grid-cols-2 gap-2"><Tuile libelle="Net mensuel du salarié" valeur={fcfa(coutEmb.net)} /><Tuile libelle="Charges patronales" valeur={fcfa(coutEmb.chargesPatronales)} /><Tuile libelle="Coût mensuel" valeur={fcfa(coutEmb.coutMensuel)} /><Tuile libelle="Coût annuel" valeur={fcfa(coutEmb.coutAnnuel)} />{coutEmb.avertissements.map((a, i) => <p key={i} className="col-span-2 text-xs text-amber-700 dark:text-amber-300">{a}</p>)}</div>}
        </div>
      </div>
      {res && (
        <div className="apix-card mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2" />{res.map((r, i) => <th key={i} className="p-2 text-right">{r.libelle} {meilleur === r && <Pastille ton="vert">meilleur net</Pastille>}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {([["coutSalaireAnnuel", "Coût du salaire pour la société"], ["cotisationsEtImpotSalaire", "Cotisations et impôt sur salaire"], ["impotSocietes", "Impôt sur les sociétés"], ["dividendesVerses", "Dividendes versés"], ["retenueDividendes", "Retenue sur dividendes"], ["netDirigeant", "Net perçu par le dirigeant"], ["prelevementsTotaux", "Total des prélèvements"], ["resteEnSociete", "Bénéfice laissé en société"]] as [keyof Resultat, string][]).map(([k, l]) => <tr key={k} className={k === "netDirigeant" ? "font-semibold" : ""}><td className="p-2">{l}</td>{res.map((r, i) => <td key={i} className="p-2 text-right tabular-nums">{r.erreur ? r.erreur : fcfa(Number(r[k]) || 0)}{k === "dividendesVerses" && r.dividendesPlafonnes ? " *" : ""}</td>)}</tr>)}
              <tr><td className="p-2">Taux global de prélèvement</td>{res.map((r, i) => <td key={i} className="p-2 text-right">{r.tauxPrelevement ?? "—"} %</td>)}</tr>
            </tbody>
          </table>
          <p className="p-3 text-xs text-muted-foreground">* Dividendes plafonnés au bénéfice distribuable après impôt. Calcul simplifié : il ne tient compte ni des réserves légales, ni de l&apos;impôt minimum, ni de la situation fiscale personnelle du dirigeant hors salaire.</p>
        </div>
      )}
    </div>
  );
}
