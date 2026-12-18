"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, LineChart, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { HYPOTHESES_PAR_DEFAUT, ajouterMois, projeter, type Base, type Hypotheses, type Mois, type Synthese } from "@/lib/conseil/previsions";

// Prévisions à trois états avec scénarios « et si ». Chaque hypothèse modifiée
// recalcule aussitôt résultat, trésorerie et bilan ; le bilan s'équilibre par
// construction et l'écran le vérifie mois par mois.

type Client = { id: string; nom: string };
type Scenario = { id: string; nom: string; hypotheses: { base: Base; hypotheses: Hypotheses }; syntheses: Synthese | null; updatedAt: string };

const fcfa = (n: number) => Math.round(n).toLocaleString("fr-FR");
const LIB_BASE: [keyof Base, string][] = [
  ["ca", "Chiffre d'affaires annuel"], ["achats", "Achats consommés"], ["externes", "Charges externes"], ["impots", "Impôts et taxes"],
  ["personnel", "Charges de personnel"], ["dotations", "Dotations aux amortissements"], ["financieres", "Charges financières"],
  ["immobilisationsNettes", "Immobilisations nettes"], ["stocks", "Stocks"], ["creancesClients", "Créances clients"], ["tresorerie", "Trésorerie"],
  ["capitauxPropres", "Capitaux propres"], ["emprunts", "Emprunts"], ["dettesFournisseurs", "Dettes fournisseurs"],
];

export default function PrevisionsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [base, setBase] = useState<Base | null>(null);
  const [info, setInfo] = useState<{ finPeriode: string; nbEcritures: number } | null>(null);
  const [h, setH] = useState<Hypotheses>({ ...HYPOTHESES_PAR_DEFAUT, debut: ajouterMois(new Date().toISOString().slice(0, 7), 1) });
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [nom, setNom] = useState("Scénario central");
  const [vue, setVue] = useState<"resultat" | "tresorerie" | "bilan">("tresorerie");
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json())
      .then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);

  const charger = useCallback(async (id: string) => {
    if (!id) return;
    setChargement(true);
    try {
      const r = await fetch(`/api/conseil/previsions?clientId=${id}`); const d = await r.json();
      if (!r.ok) { toast.error(d.error); return; }
      setBase(d.base); setInfo({ finPeriode: d.finPeriode, nbEcritures: d.nbEcritures }); setScenarios(d.scenarios); setScenarioId(null);
      setH((x) => ({ ...x, debut: ajouterMois(d.finPeriode, 1) }));
    } finally { setChargement(false); }
  }, []);
  useEffect(() => { charger(clientId); }, [clientId, charger]);

  const calcul = useMemo(() => (base ? projeter(base, h) : null), [base, h]);

  const enregistrer = async () => {
    if (!base) return;
    const r = await fetch("/api/conseil/previsions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, nom, base, hypotheses: h, id: scenarioId ?? undefined }) });
    const d = await r.json();
    if (!r.ok) { toast.error(d.error || "Enregistrement impossible."); return; }
    toast.success("Scénario enregistré."); setScenarioId(d.id); charger(clientId).then(() => setScenarioId(d.id));
  };
  const supprimer = async (id: string) => {
    await fetch(`/api/conseil/previsions?id=${id}`, { method: "DELETE" });
    setScenarios((s) => s.filter((x) => x.id !== id)); if (scenarioId === id) setScenarioId(null);
  };
  const ouvrir = (s: Scenario) => { setBase(s.hypotheses.base); setH(s.hypotheses.hypotheses); setNom(s.nom); setScenarioId(s.id); };

  const num = (v: number, set: (n: number) => void, w = "w-28") => <input type="number" value={Number.isFinite(v) ? v : 0} onChange={(e) => set(Number(e.target.value))} className={`${w} rounded border border-border bg-background px-2 py-1 text-sm text-right`} />;
  const hyp = (k: keyof Hypotheses, label: string, suffixe: string) => (
    <label className="flex items-center justify-between gap-2 text-sm"><span>{label}</span><span className="flex items-center gap-1">{num(h[k] as number, (n) => setH({ ...h, [k]: n }), "w-20")}<span className="text-xs text-muted-foreground w-8">{suffixe}</span></span></label>
  );

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><LineChart /> Prévisions à trois états</h1>
        <p className="page-subtitle">Compte de résultat, trésorerie et bilan prévisionnels reliés, mois par mois. Changez une hypothèse (croissance, embauche, investissement, emprunt, délai client) : les trois états se recalculent ensemble. Enregistrez plusieurs scénarios pour les comparer avec le client.</p>
      </div>

      <div className="apix-card p-4 flex flex-wrap items-center gap-3">
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm min-w-64">
          <option value="">Choisir le dossier client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
        {chargement && <Loader2 className="animate-spin" size={18} />}
        {info && <span className="text-xs text-muted-foreground">Base tirée de {info.nbEcritures} écritures (12 mois jusqu&apos;à {info.finPeriode}) ; chaque montant est modifiable.</span>}
      </div>

      {base && calcul && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="apix-card p-4 space-y-2">
              <h2 className="font-semibold">Point de départ</h2>
              {LIB_BASE.map(([k, l], i) => (
                <div key={k}>
                  {i === 7 && <p className="mt-3 mb-1 text-xs font-bold uppercase text-muted-foreground">Bilan d&apos;ouverture</p>}
                  <label className="flex items-center justify-between gap-2 text-sm"><span>{l}</span>{num(base[k], (n) => setBase({ ...base, [k]: n }), "w-36")}</label>
                </div>
              ))}
            </div>
            <div className="apix-card p-4 space-y-2">
              <h2 className="font-semibold">Hypothèses</h2>
              <label className="flex items-center justify-between text-sm"><span>Premier mois</span><input type="month" value={h.debut} onChange={(e) => setH({ ...h, debut: e.target.value })} className="rounded border border-border bg-background px-2 py-1 text-sm" /></label>
              <label className="flex items-center justify-between text-sm"><span>Horizon</span>
                <select value={h.duree} onChange={(e) => setH({ ...h, duree: Number(e.target.value) as 12 | 24 | 36 })} className="rounded border border-border bg-background px-2 py-1 text-sm"><option value={12}>12 mois</option><option value={24}>24 mois</option><option value={36}>36 mois</option></select>
              </label>
              {hyp("croissanceCA", "Croissance du CA / an", "%")}
              <label className="flex items-center justify-between gap-2 text-sm"><span>Achats en % du CA</span><span className="flex items-center gap-1"><input type="number" placeholder="historique" value={h.tauxAchats ?? ""} onChange={(e) => setH({ ...h, tauxAchats: e.target.value === "" ? null : Number(e.target.value) })} className="w-20 rounded border border-border bg-background px-2 py-1 text-sm text-right" /><span className="text-xs text-muted-foreground w-8">%</span></span></label>
              {hyp("variationExternes", "Hausse des charges externes / an", "%")}
              {hyp("augmentationSalaires", "Augmentation des salaires / an", "%")}
              {hyp("chargesSociales", "Charges patronales (embauches)", "%")}
              {hyp("delaiClients", "Délai de paiement clients", "jours")}
              {hyp("delaiFournisseurs", "Délai de paiement fournisseurs", "jours")}
              {hyp("tauxIS", "Impôt sur les sociétés", "%")}
            </div>
            <div className="apix-card p-4 space-y-3">
              <h2 className="font-semibold">Événements « et si »</h2>
              <Evenements titre="Embauches" lignes={h.embauches} vide={{ mois: 1, nombre: 1, salaireMensuel: 300000 }} champs={[["mois", "Mois"], ["nombre", "Nb"], ["salaireMensuel", "Brut mensuel"]]} onChange={(l) => setH({ ...h, embauches: l })} />
              <Evenements titre="Investissements" lignes={h.investissements} vide={{ mois: 1, montant: 5000000, dureeAnnees: 5 }} champs={[["mois", "Mois"], ["montant", "Montant"], ["dureeAnnees", "Amort. (ans)"]]} onChange={(l) => setH({ ...h, investissements: l })} />
              <Evenements titre="Emprunts" lignes={h.emprunts} vide={{ mois: 1, montant: 10000000, tauxAnnuel: 9, dureeMois: 36 }} champs={[["mois", "Mois"], ["montant", "Montant"], ["tauxAnnuel", "Taux %"], ["dureeMois", "Durée (mois)"]]} onChange={(l) => setH({ ...h, emprunts: l })} />
              <Evenements titre="Apports en capital" lignes={h.apports} vide={{ mois: 1, montant: 5000000 }} champs={[["mois", "Mois"], ["montant", "Montant"]]} onChange={(l) => setH({ ...h, apports: l })} />
              <Evenements titre="Dividendes versés" lignes={h.dividendes} vide={{ mois: 6, montant: 2000000 }} champs={[["mois", "Mois"], ["montant", "Montant"]]} onChange={(l) => setH({ ...h, dividendes: l })} />
            </div>
          </div>

          <Indicateurs s={calcul.synthese} equilibre={calcul.mois.every((m) => m.equilibre)} />
          <CourbeTresorerie mois={calcul.mois} />

          <div className="apix-card">
            <div className="flex gap-1 border-b border-border p-2">
              {([["tresorerie", "Trésorerie"], ["resultat", "Compte de résultat"], ["bilan", "Bilan"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setVue(k)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${vue === k ? "bg-primary text-[#FFFFFF]" : ""}`}>{l}</button>
              ))}
            </div>
            <Tableau mois={calcul.mois} vue={vue} />
          </div>

          <div className="apix-card p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input value={nom} onChange={(e) => setNom(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-2"><Save size={16} /> {scenarioId ? "Mettre à jour" : "Enregistrer le scénario"}</button>
              {scenarioId && <button onClick={() => { setScenarioId(null); setNom(`${nom} (variante)`); }} className="text-sm underline">Enregistrer comme nouveau</button>}
            </div>
            {scenarios.length > 0 && (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Scénario</th><th className="text-right">CA</th><th className="text-right">Résultat net</th><th className="text-right">Trésorerie mini</th><th className="text-right">Besoin de financement</th><th></th></tr></thead>
                <tbody>{scenarios.map((s) => (
                  <tr key={s.id} className={`border-t border-border ${s.id === scenarioId ? "font-semibold" : ""}`}>
                    <td className="py-1.5"><button onClick={() => ouvrir(s)} className="underline">{s.nom}</button></td>
                    <td className="text-right">{fcfa(s.syntheses?.caTotal ?? 0)}</td><td className="text-right">{fcfa(s.syntheses?.resultatNet ?? 0)}</td>
                    <td className="text-right">{fcfa(s.syntheses?.tresorerieMin ?? 0)}</td><td className="text-right">{fcfa(s.syntheses?.besoinFinancement ?? 0)}</td>
                    <td className="text-right"><button onClick={() => supprimer(s.id)} className="p-1 text-[#991B1B]"><Trash2 size={14} /></button></td>
                  </tr>))}</tbody>
              </table>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Simplifications : TVA neutre ; impôt sur les sociétés provisionné au taux saisi et payé au 4e mois de l&apos;année suivante ; stocks constants ; emprunts existants remboursés sur 5 ans faute de tableau d&apos;amortissement ; un écart dans le bilan d&apos;ouverture saisi est porté en « autres éléments nets ».</p>
        </>
      )}
    </div>
  );
}

function Evenements<T extends { mois: number }>({ titre, lignes, vide, champs, onChange }: { titre: string; lignes: T[]; vide: T; champs: [keyof T, string][]; onChange: (l: T[]) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between"><p className="text-sm font-semibold">{titre}</p><button onClick={() => onChange([...lignes, { ...vide }])} className="p-1"><Plus size={14} /></button></div>
      {lignes.map((l, i) => (
        <div key={i} className="mt-1 flex flex-wrap items-center gap-1 text-xs">
          {champs.map(([k, lib]) => (
            <label key={String(k)} className="flex items-center gap-1">{lib}<input type="number" value={l[k] as number} onChange={(e) => onChange(lignes.map((x, j) => (j === i ? { ...x, [k]: Number(e.target.value) } : x)))} className="w-20 rounded border border-border bg-background px-1 py-0.5 text-right" /></label>
          ))}
          <button onClick={() => onChange(lignes.filter((_, j) => j !== i))} className="text-[#991B1B]"><Trash2 size={12} /></button>
        </div>
      ))}
    </div>
  );
}

function Indicateurs({ s, equilibre }: { s: Synthese; equilibre: boolean }) {
  const cartes: [string, string, boolean?][] = [
    ["Chiffre d'affaires cumulé", `${fcfa(s.caTotal)} F`], ["Résultat net cumulé", `${fcfa(s.resultatNet)} F (${s.margeNette} %)`, s.resultatNet < 0],
    ["Trésorerie la plus basse", `${fcfa(s.tresorerieMin)} F en ${s.moisTresorerieMin}`, s.tresorerieMin < 0], ["Trésorerie finale", `${fcfa(s.tresorerieFin)} F`, s.tresorerieFin < 0],
  ];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cartes.map(([k, v, alerte]) => <div key={k} className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">{k}</p><p className={`mt-1 font-bold ${alerte ? "text-[#B91C1C]" : ""}`}>{v}</p></div>)}
      </div>
      {s.moisDecouvert ? (
        <p className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-[#991B1B]"><AlertTriangle size={16} /> La trésorerie devient négative en {s.moisDecouvert}. Besoin de financement estimé : {fcfa(s.besoinFinancement)} FCFA.</p>
      ) : <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-[#065F46]"><CheckCircle2 size={16} /> La trésorerie reste positive sur tout l&apos;horizon.</p>}
      {!equilibre && <p className="text-sm text-[#B91C1C]">Bilan déséquilibré sur au moins un mois : signalez-le, c&apos;est une anomalie du calcul.</p>}
    </div>
  );
}

function CourbeTresorerie({ mois }: { mois: Mois[] }) {
  const L = 900, H = 180, marge = 8;
  const valeurs = mois.map((m) => m.tresorerie);
  const min = Math.min(0, ...valeurs), max = Math.max(0, ...valeurs);
  const y = (v: number) => H - marge - ((v - min) / (max - min || 1)) * (H - 2 * marge);
  const x = (i: number) => marge + (i / Math.max(1, mois.length - 1)) * (L - 2 * marge);
  const chemin = valeurs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <div className="apix-card p-4">
      <p className="text-sm font-semibold">Trésorerie de fin de mois (FCFA)</p>
      <svg viewBox={`0 0 ${L} ${H + 18}`} className="mt-2 w-full">
        <line x1={marge} x2={L - marge} y1={y(0)} y2={y(0)} stroke="#94A3B8" strokeDasharray="4 4" />
        <path d={chemin} fill="none" stroke="#006B3F" strokeWidth={2.5} />
        {valeurs.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={v < 0 ? "#B91C1C" : "#006B3F"}><title>{`${mois[i].mois} : ${fcfa(v)}`}</title></circle>)}
        {mois.map((m, i) => (i % Math.ceil(mois.length / 12) === 0 ? <text key={m.mois} x={x(i)} y={H + 14} fontSize={10} textAnchor="middle" fill="#64748B">{m.mois}</text> : null))}
      </svg>
    </div>
  );
}

const LIGNES: Record<"resultat" | "tresorerie" | "bilan", [keyof Mois, string, boolean?][]> = {
  resultat: [["ca", "Chiffre d'affaires"], ["achats", "Achats consommés"], ["externes", "Charges externes"], ["impots", "Impôts et taxes"], ["personnel", "Personnel"], ["dotations", "Dotations"], ["financieres", "Charges financières"], ["resultatAvantImpot", "Résultat avant impôt", true], ["is", "Impôt sur les sociétés"], ["resultatNet", "Résultat net", true]],
  tresorerie: [["caf", "Capacité d'autofinancement"], ["variationBfr", "Variation du BFR (−)"], ["fluxExploitation", "Flux d'exploitation", true], ["investissements", "Investissements (−)"], ["empruntsRecus", "Emprunts reçus"], ["remboursements", "Remboursements (−)"], ["apports", "Apports"], ["dividendes", "Dividendes (−)"], ["variationTresorerie", "Variation de trésorerie", true], ["tresorerie", "Trésorerie fin de mois", true]],
  bilan: [["immobilisationsNettes", "Immobilisations nettes"], ["stocks", "Stocks"], ["creancesClients", "Créances clients"], ["tresorerie", "Trésorerie"], ["totalActif", "Total actif", true], ["capitauxPropres", "Capitaux propres"], ["empruntsRestants", "Emprunts"], ["dettesFournisseurs", "Dettes fournisseurs"], ["dettesFiscales", "Impôt à payer"], ["autresNets", "Autres éléments nets"], ["totalPassif", "Total passif", true]],
};

function Tableau({ mois, vue }: { mois: Mois[]; vue: "resultat" | "tresorerie" | "bilan" }) {
  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead><tr><th className="sticky left-0 bg-card p-2 text-left">FCFA</th>{mois.map((m) => <th key={m.mois} className="p-2 text-right whitespace-nowrap">{m.mois}</th>)}</tr></thead>
        <tbody>{LIGNES[vue].map(([k, l, gras]) => (
          <tr key={String(k)} className={`border-t border-border ${gras ? "font-bold" : ""}`}>
            <td className="sticky left-0 bg-card p-2 whitespace-nowrap">{l}</td>
            {mois.map((m) => { const v = m[k] as number; return <td key={m.mois} className={`p-2 text-right tabular-nums ${v < 0 ? "text-[#B91C1C]" : ""}`}>{fcfa(v)}</td>; })}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
