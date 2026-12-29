"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, ShieldCheck, Radar, Calculator, AlertTriangle, Download, X, CalendarClock } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { BASES_SIGNIFICATION, FACTEURS_CONFIANCE, FORMES, echantillonUnitesMonetaires, seuils, type BaseSignification } from "@/lib/cac/regles";

type Echeance = { exercice: number; cloture: string; rapports: string; ag: string; statut: string; dernier: boolean };
type Mandat = { id: string; clientId: string; client: string; forme: string | null; role: string; coCommissaire: string | null; premierExercice: number; nbExercices: number; honorairesAnnuels: number | null; associeSignataire: string | null; statut: string; echeances: { exercices: Echeance[]; prochain: Echeance | null; finMandat: string; renouvellementAPreparer: boolean; termine: boolean } };
type LigneDetecteur = { clientId: string; nom: string; forme: string | null; effectif: number | null; cacExterne: string | null; periodeBalance: string | null; indicateurs: { totalBilan: number; chiffreAffaires: number } | null; obligation: { obligatoire: boolean | null; motif: string }; opportunite: { statut: string; texte: string } };

const fcfa = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} FCFA`);
const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR");
const champ = "rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";

export default function CacPage() {
  const [onglet, setOnglet] = useState<"portefeuille" | "detecteur" | "outils">("portefeuille");
  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">Commissariat aux comptes</h2>
        <p className="page-subtitle">Mandats et échéances, sociétés tenues de nommer un commissaire aux comptes, seuils de signification et échantillonnage.</p>
        <nav aria-label="Outils du commissariat aux comptes" className="mt-3 flex flex-wrap gap-2 text-sm">
          {([["/cac/dossiers", "Dossiers annuels"], ["/cac/qualite", "Gestion de la qualité (ISQM 1)"], ["/cac/independance", "Indépendance"], ["/cac/calendrier", "Calendrier légal"], ["/cac/alerte", "Procédure d'alerte"], ["/cac/revelations", "Faits délictueux"]] as const).map(([href, l]) => <Link key={href} href={href} className="rounded-full border border-border px-3 py-1 hover:border-primary hover:text-primary">{l}</Link>)}
        </nav>
      </div>
      <div className="flex gap-1 border-b border-border">
        {([["portefeuille", "Portefeuille de mandats", ShieldCheck], ["detecteur", "Détecteur de mandats", Radar], ["outils", "Seuils et échantillonnage", Calculator]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => setOnglet(k)} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm font-semibold border-b-2", onglet === k ? "border-primary text-primary" : "border-transparent text-muted-foreground")}><I className="h-4 w-4" />{l}</button>
        ))}
      </div>
      {onglet === "portefeuille" && <Portefeuille />}
      {onglet === "detecteur" && <Detecteur />}
      {onglet === "outils" && <Outils />}
    </div>
  );
}

function Portefeuille() {
  const [d, setD] = useState<{ mandats: Mandat[]; synthese: { actifs: number; honoraires: number; rapportsSous60Jours: number; renouvellements: number } } | null>(null);
  const [ajout, setAjout] = useState(false);
  const charger = useCallback(() => { fetch("/api/cac/mandats").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  useEffect(() => { charger(); }, [charger]);
  const changerStatut = async (id: string, statut: string) => {
    const r = await fetch(`/api/cac/mandats/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ statut }) });
    if (r.ok) charger(); else toast.error("Modification impossible");
  };
  if (!d) return <Loader2 className="h-5 w-5 animate-spin" />;
  const s = d.synthese;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Mandats actifs", String(s.actifs)], ["Honoraires annuels", fcfa(s.honoraires)], ["Rapports à remettre sous 60 j", String(s.rapportsSous60Jours)], ["Renouvellements à préparer", String(s.renouvellements)]].map(([k, v]) => (
          <div key={k} className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">{k}</div><div className="mt-1 text-xl font-bold">{v}</div></div>
        ))}
      </div>
      <div className="flex justify-end"><button onClick={() => setAjout(true)} className="apix-btn-primary inline-flex items-center gap-2"><Plus className="h-4 w-4" />Nouveau mandat</button></div>
      {d.mandats.length === 0 ? <div className="apix-card p-8 text-center text-sm text-muted-foreground">Aucun mandat enregistré. Ajoutez vos mandats en cours, ou consultez le détecteur pour en trouver de nouveaux.</div> : (
        <div className="apix-card divide-y divide-border">
          {d.mandats.map((m) => {
            const p = m.echeances.prochain;
            const proche = p && Date.parse(p.rapports) - Date.now() < 60 * 86_400_000 && Date.parse(p.rapports) > Date.now();
            return (
              <div key={m.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{m.client}{m.forme ? ` (${m.forme})` : ""}</div>
                  <div className="text-xs text-muted-foreground">{m.role === "TITULAIRE" ? "Titulaire" : m.role === "SUPPLEANT" ? "Suppléant" : "Co-commissaire"}{m.coCommissaire ? ` avec ${m.coCommissaire}` : ""} · exercices {m.premierExercice} à {m.premierExercice + m.nbExercices - 1}{m.associeSignataire ? ` · signataire ${m.associeSignataire}` : ""}{m.honorairesAnnuels ? ` · ${fcfa(m.honorairesAnnuels)}/an` : ""}</div>
                </div>
                {m.statut === "ACTIF" && p && (
                  <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", proche ? "text-[#B45309]" : "text-muted-foreground")}><CalendarClock className="h-3.5 w-3.5" />Exercice {p.exercice} : rapports avant le {date(p.rapports)}, AG au plus tard le {date(p.ag)}</span>
                )}
                {m.statut === "ACTIF" && m.echeances.renouvellementAPreparer && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-[#92400E]">Renouvellement à préparer</span>}
                {m.statut === "ACTIF" && m.echeances.termine && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-[#9F1239]">Mandat échu</span>}
                <select value={m.statut} onChange={(e) => changerStatut(m.id, e.target.value)} className="rounded-md border border-border bg-card px-2 py-1 text-xs">
                  <option value="ACTIF">Actif</option><option value="TERMINE">Terminé</option><option value="NON_RENOUVELE">Non renouvelé</option><option value="DEMISSION">Démission</option>
                </select>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Échéances calculées par défaut : assemblée au plus tard six mois après la clôture, rapports remis quinze jours avant. Vérifiez la durée du mandat et les délais dans les statuts et l&apos;acte de nomination.</p>
      {ajout && <NouveauMandat fermer={() => setAjout(false)} cree={() => { setAjout(false); charger(); }} />}
    </div>
  );
}

function NouveauMandat({ fermer, cree, clientId: clientInitial }: { fermer: () => void; cree: () => void; clientId?: string }) {
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [f, setF] = useState({ clientId: clientInitial ?? "", role: "TITULAIRE", coCommissaire: "", premierExercice: String(new Date().getFullYear()), nbExercices: "", moisCloture: "12", honorairesAnnuels: "", associeSignataire: "", dateNomination: "" });
  useEffect(() => { fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {}); }, []);
  const creer = async () => {
    const num = (x: string) => (x.trim() ? Number(x.replace(/\s/g, "")) : undefined);
    const r = await fetch("/api/cac/mandats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, premierExercice: num(f.premierExercice), nbExercices: num(f.nbExercices), moisCloture: num(f.moisCloture), honorairesAnnuels: num(f.honorairesAnnuels), dateNomination: f.dateNomination || null }) });
    const j = await r.json();
    if (!r.ok) toast.error(j.error || "Création impossible"); else { toast.success("Mandat enregistré"); cree(); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fermer}>
      <div className="w-full max-w-lg space-y-3 rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="font-bold">Nouveau mandat</h3><button onClick={fermer}><X className="h-4 w-4" /></button></div>
        <select className={cn(champ, "w-full")} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}><option value="">Société…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <div className="grid grid-cols-2 gap-2">
          <select className={champ} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="TITULAIRE">Titulaire</option><option value="SUPPLEANT">Suppléant</option><option value="CO_COMMISSAIRE">Co-commissaire</option></select>
          <input className={champ} placeholder="Co-commissaire (facultatif)" value={f.coCommissaire} onChange={(e) => setF({ ...f, coCommissaire: e.target.value })} />
          <label className="text-[11px] text-muted-foreground">Premier exercice certifié<input className={cn(champ, "w-full")} inputMode="numeric" value={f.premierExercice} onChange={(e) => setF({ ...f, premierExercice: e.target.value })} /></label>
          <label className="text-[11px] text-muted-foreground">Nombre d&apos;exercices (vide : selon la forme)<input className={cn(champ, "w-full")} inputMode="numeric" value={f.nbExercices} onChange={(e) => setF({ ...f, nbExercices: e.target.value })} /></label>
          <label className="text-[11px] text-muted-foreground">Mois de clôture<input className={cn(champ, "w-full")} inputMode="numeric" value={f.moisCloture} onChange={(e) => setF({ ...f, moisCloture: e.target.value })} /></label>
          <label className="text-[11px] text-muted-foreground">Date de nomination<input type="date" className={cn(champ, "w-full")} value={f.dateNomination} onChange={(e) => setF({ ...f, dateNomination: e.target.value })} /></label>
          <input className={champ} inputMode="numeric" placeholder="Honoraires annuels (FCFA)" value={f.honorairesAnnuels} onChange={(e) => setF({ ...f, honorairesAnnuels: e.target.value })} />
          <input className={champ} placeholder="Associé signataire" value={f.associeSignataire} onChange={(e) => setF({ ...f, associeSignataire: e.target.value })} />
        </div>
        <button disabled={!f.clientId} onClick={creer} className="apix-btn-primary w-full disabled:opacity-50">Enregistrer le mandat</button>
      </div>
    </div>
  );
}

const STATUT_DETECTEUR: Record<string, string> = {
  A_PROPOSER: "bg-emerald-100 text-[#065F46]", INCOMPATIBLE: "bg-rose-100 text-[#9F1239]", POURVU: "bg-slate-100 text-[#475569]",
  EN_PORTEFEUILLE: "bg-sky-100 text-[#075985]", NON_CONCERNE: "bg-slate-50 text-[#64748B]",
};

function Detecteur() {
  const [lignes, setLignes] = useState<LigneDetecteur[] | null>(null);
  const [mandatPour, setMandatPour] = useState<string | null>(null);
  const charger = useCallback(() => { fetch("/api/cac/detecteur").then((r) => r.json()).then((d) => setLignes(d.lignes ?? [])).catch(() => setLignes([])); }, []);
  useEffect(() => { charger(); }, [charger]);
  const maj = async (clientId: string, data: Record<string, unknown>) => {
    const r = await fetch("/api/cac/detecteur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, ...data }) });
    if (r.ok) charger(); else toast.error("Mise à jour impossible");
  };
  if (!lignes) return <Loader2 className="h-5 w-5 animate-spin" />;
  const aProposer = lignes.filter((l) => l.opportunite.statut === "A_PROPOSER").length;
  return (
    <div className="space-y-4">
      <div className="apix-card p-4 text-sm">
        <b>{aProposer} société(s) tenue(s) de nommer un commissaire aux comptes</b> sans en avoir, d&apos;après leur forme juridique et leur dernière balance. Règle appliquée (Acte uniforme OHADA sur les sociétés commerciales) : toujours pour une SA ; pour une SARL ou une SAS, au-delà de deux des trois seuils — total du bilan 125 M FCFA, chiffre d&apos;affaires 250 M FCFA, 50 salariés permanents. Renseignez la forme juridique et l&apos;effectif quand ils manquent.
      </div>
      <div className="apix-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th className="p-3">Société</th><th>Forme</th><th>Effectif</th><th className="text-right">Total bilan</th><th className="text-right">Chiffre d&apos;affaires</th><th>CAC actuel</th><th className="p-3">Conclusion</th></tr></thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.clientId} className="border-t border-border align-top">
                <td className="p-3 font-semibold">{l.nom}<div className="text-[11px] font-normal text-muted-foreground">{l.periodeBalance ? `Balance ${l.periodeBalance}` : "Aucune balance importée"}</div></td>
                <td className="py-3"><select defaultValue={l.forme ?? ""} onChange={(e) => maj(l.clientId, { formeJuridique: e.target.value || null })} className="rounded-md border border-border bg-card px-1.5 py-1 text-xs"><option value="">—</option>{FORMES.map((f) => <option key={f}>{f}</option>)}</select></td>
                <td className="py-3"><input defaultValue={l.effectif ?? ""} onBlur={(e) => maj(l.clientId, { effectifDeclare: e.target.value.trim() ? Number(e.target.value) : null })} inputMode="numeric" className="w-16 rounded-md border border-border bg-card px-1.5 py-1 text-xs" /></td>
                <td className="py-3 text-right tabular-nums">{fcfa(l.indicateurs?.totalBilan)}</td>
                <td className="py-3 text-right tabular-nums">{fcfa(l.indicateurs?.chiffreAffaires)}</td>
                <td className="py-3"><input defaultValue={l.cacExterne ?? ""} placeholder="Aucun" onBlur={(e) => e.target.value !== (l.cacExterne ?? "") && maj(l.clientId, { cacExterne: e.target.value })} className="w-32 rounded-md border border-border bg-card px-1.5 py-1 text-xs" /></td>
                <td className="p-3">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", STATUT_DETECTEUR[l.opportunite.statut])}>{l.opportunite.texte}</span>
                  <div className="mt-1 text-[11px] text-muted-foreground">{l.obligation.motif}</div>
                  {l.opportunite.statut === "A_PROPOSER" && <button onClick={() => setMandatPour(l.clientId)} className="mt-1 text-xs font-semibold text-primary underline">Enregistrer le mandat obtenu</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mandatPour && <NouveauMandat clientId={mandatPour} fermer={() => setMandatPour(null)} cree={() => { setMandatPour(null); charger(); }} />}
    </div>
  );
}

function Outils() {
  const [base, setBase] = useState<BaseSignification>("RESULTAT");
  const [valeur, setValeur] = useState("");
  const [pourcent, setPourcent] = useState("5");
  const [risque, setRisque] = useState<"FAIBLE" | "MOYEN" | "ELEVE">("MOYEN");
  const s = useMemo(() => (Number(valeur.replace(/\s/g, "")) ? seuils(base, Number(valeur.replace(/\s/g, "")), Number(pourcent.replace(",", ".")) || 0, risque) : null), [base, valeur, pourcent, risque]);

  const [population, setPopulation] = useState("");
  const [confiance, setConfiance] = useState<keyof typeof FACTEURS_CONFIANCE>(95);
  const [graine, setGraine] = useState(1);
  const elements = useMemo(() => population.split(/\r?\n/).map((l) => l.split(/[;\t]/)).filter((c) => c.length >= 2).map((c, i) => ({ id: c[0].trim() || `L${i + 1}`, montant: Number(c[c.length - 1].replace(/\s/g, "").replace(",", ".")) })).filter((e) => Number.isFinite(e.montant)), [population]);
  const ech = useMemo(() => (s && elements.length ? echantillonUnitesMonetaires(elements, s.seuilPlanification, confiance, graine) : null), [s, elements, confiance, graine]);

  const exporter = () => {
    if (!ech) return;
    const csv = ["Élément;Montant;Motif de sélection", ...ech.selection.map((x) => `${x.id};${x.montant};${x.motif}`), "", `Population;${ech.total}`, `Intervalle;${ech.intervalle}`, `Départ aléatoire;${ech.depart}`, `Graine;${graine}`, `Seuil de planification;${s?.seuilPlanification}`, `Niveau de confiance;${confiance} %`].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "echantillon-unites-monetaires.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="apix-card p-5 space-y-3">
        <h3 className="font-bold">Seuil de signification (ISA 320)</h3>
        <select className={cn(champ, "w-full")} value={base} onChange={(e) => { const b = e.target.value as BaseSignification; setBase(b); setPourcent(String(BASES_SIGNIFICATION[b].min)); }}>{Object.entries(BASES_SIGNIFICATION).map(([k, v]) => <option key={k} value={k}>{v.libelle} ({v.min} à {v.max} %)</option>)}</select>
        <div className="grid grid-cols-3 gap-2">
          <input className={cn(champ, "col-span-2")} inputMode="numeric" placeholder="Montant de la base (FCFA)" value={valeur} onChange={(e) => setValeur(e.target.value)} />
          <input className={champ} inputMode="decimal" placeholder="%" value={pourcent} onChange={(e) => setPourcent(e.target.value)} />
        </div>
        <select className={cn(champ, "w-full")} value={risque} onChange={(e) => setRisque(e.target.value as typeof risque)}><option value="FAIBLE">Risque d&apos;anomalies faible</option><option value="MOYEN">Risque d&apos;anomalies moyen</option><option value="ELEVE">Risque d&apos;anomalies élevé</option></select>
        {s && (
          <div className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-sm">
            <div className="flex justify-between"><span>Seuil de signification</span><b className="tabular-nums">{fcfa(s.signification)}</b></div>
            <div className="flex justify-between"><span>Seuil de planification ({Math.round(s.ratioExecution * 100)} %)</span><b className="tabular-nums">{fcfa(s.seuilPlanification)}</b></div>
            <div className="flex justify-between"><span>Anomalies manifestement insignifiantes (5 %)</span><b className="tabular-nums">{fcfa(s.anomaliesInsignifiantes)}</b></div>
            {s.horsFourchette && <p className="flex items-center gap-1 text-xs text-[#B45309]"><AlertTriangle className="h-3.5 w-3.5" />Pourcentage hors de la fourchette usuelle ({s.fourchette}) : justifiez-le dans le dossier.</p>}
          </div>
        )}
      </div>
      <div className="apix-card p-5 space-y-3">
        <h3 className="font-bold">Échantillonnage en unités monétaires</h3>
        <p className="text-xs text-muted-foreground">Collez la population (une ligne par élément : référence ; montant), par exemple les factures fournisseurs exportées du grand livre. L&apos;intervalle découle du seuil de planification calculé à gauche.</p>
        <textarea className={cn(champ, "w-full font-mono text-xs")} rows={7} placeholder={"FAC-0012;1250000\nFAC-0013;380000\n…"} value={population} onChange={(e) => setPopulation(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select className={champ} value={confiance} onChange={(e) => setConfiance(Number(e.target.value) as typeof confiance)}>{Object.keys(FACTEURS_CONFIANCE).map((k) => <option key={k} value={k}>Confiance {k} %</option>)}</select>
          <span className="text-xs text-muted-foreground">Graine {graine}</span>
          <button onClick={() => setGraine(Math.floor(Math.random() * 1_000_000))} className="text-xs font-semibold text-primary underline">Nouveau tirage</button>
        </div>
        {!s && <p className="text-xs text-[#B45309]">Calculez d&apos;abord le seuil de signification.</p>}
        {ech && (
          <div className="space-y-2 text-sm">
            <p>{elements.length} éléments pour {fcfa(ech.total)} · intervalle {fcfa(ech.intervalle)} · départ {ech.depart.toLocaleString("fr-FR")} → <b>{ech.selection.length} élément(s) à tester</b></p>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-xs"><tbody>{ech.selection.map((x) => <tr key={x.id} className="border-t border-border"><td className="p-1.5 font-mono">{x.id}</td><td className="p-1.5 text-right tabular-nums">{fcfa(x.montant)}</td><td className="p-1.5 text-muted-foreground">{x.motif}</td></tr>)}</tbody></table>
            </div>
            <button onClick={exporter} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Download className="h-4 w-4" />Exporter pour le dossier (CSV)</button>
          </div>
        )}
      </div>
    </div>
  );
}
