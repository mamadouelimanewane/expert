"use client";
import { useEffect, useState } from "react";

type LT = { ref: string; libelle: string; ouverture: number; exercice: number; cloture: number; total: boolean };
type LE = { code: string; libelle: string; budget: number; cumulAnterieur: number; decaissement: number; engagement: number; realisation: number; disponible: number; taux: number };
type D = { projet: { code: string; intitule: string; bailleur: string; compteTresorerie: string | null }; emploisRessources: { lignes: LT[]; fondsDebut: number; encaisseNette: number; fondsFin: number; ecartControle: number; controleSur: string }; execution: { lignes: LE[]; total: LE & { taux: number } }; reconciliation: { ref: string; libelle: string; montant: number }[]; error?: string };
const f = (n?: number) => (n === undefined ? "" : Math.round(n).toLocaleString("fr-FR"));
const th = "p-2 text-right";

// États d'un projet de développement (SYCEBNL, chapitre 3).
export function EtatsProjet({ clientId, annee }: { clientId: string; annee: number }) {
  const [projets, setProjets] = useState<{ id: string; code: string; intitule: string }[]>([]);
  const [id, setId] = useState("");
  const [enInstance, setEnInstance] = useState("");
  const [d, setD] = useState<D | null>(null);
  useEffect(() => { fetch(`/api/ebnl/projets?clientId=${clientId}`).then((r) => r.json()).then((x) => { const l = x.projets ?? []; setProjets(l); setId(l[0]?.id ?? ""); }).catch(() => {}); }, [clientId]);
  useEffect(() => { if (!id) { setD(null); return; } fetch(`/api/ebnl/projets/${id}/etats?annee=${annee}&enInstance=${Number(enInstance) || 0}`).then((r) => r.json()).then(setD).catch(() => {}); }, [id, annee, enInstance]);
  if (!projets.length) return null;
  const t = d?.emploisRessources;
  return (
    <div className="apix-card space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p className="font-semibold">États du projet de développement</p>
        <select value={id} onChange={(e) => setId(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 print:hidden">{projets.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.intitule}</option>)}</select>
        {d && <span className="text-xs text-muted-foreground">{d.projet.bailleur}{d.projet.compteTresorerie ? ` · compte ${d.projet.compteTresorerie}` : " · aucun compte bancaire dédié renseigné"}</span>}
      </div>
      {d?.error && <p className="text-sm text-[#B91C1C]">{d.error}</p>}
      {t && <>
        <div className="overflow-x-auto"><p className="mb-2 text-sm font-bold">Tableau emplois-ressources · exercice {annee}</p>
          <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Réf.</th><th className="p-2">Désignation</th><th className={th}>Cumul au 1er janvier</th><th className={th}>Exercice {annee}</th><th className={th}>Cumul au 31 décembre</th></tr></thead>
            <tbody>{t.lignes.map((l) => <tr key={l.ref} className={`border-b border-border ${l.total ? "bg-muted/50 font-bold" : ""}`}><td className="p-2 text-xs text-muted-foreground">{l.ref}</td><td className="p-2">{l.libelle}</td><td className={th}>{f(l.ouverture)}</td><td className={th}>{f(l.exercice)}</td><td className={th}>{f(l.cloture)}</td></tr>)}
              <tr className="border-b border-border"><td className="p-2 text-xs text-muted-foreground">IV</td><td className="p-2">Fonds disponibles en début d&apos;exercice</td><td /><td className={th}>{f(t.fondsDebut)}</td><td /></tr>
              <tr className="border-b border-border font-bold"><td className="p-2 text-xs text-muted-foreground">V</td><td className="p-2">Montant net de l&apos;encaisse disponible (IV + III)</td><td /><td className={th}>{f(t.encaisseNette)}</td><td /></tr>
              <tr className="border-b border-border"><td className="p-2 text-xs text-muted-foreground">VI</td><td className="p-2">Fonds disponibles en fin d&apos;exercice{t.controleSur === "COMPTE_PROJET" ? " (solde du compte du projet)" : ""}</td><td /><td className={th}>{f(t.fondsFin)}</td><td /></tr></tbody></table>
          <p className={`mt-1 text-xs ${Math.abs(t.ecartControle) < 1 ? "text-[#065F46]" : "font-semibold text-[#B91C1C]"}`}>{Math.abs(t.ecartControle) < 1 ? "VII. Contrôle : V = VI." : `VII. Contrôle : écart de ${f(t.ecartControle)} F entre V et VI (écritures du projet non rattachées, ou mouvements du compte hors projet).`}{t.controleSur !== "COMPTE_PROJET" ? " Sans compte bancaire dédié, VI est calculé : renseignez le compte du projet pour un vrai contrôle." : ""}</p></div>
        <div className="overflow-x-auto"><p className="mb-2 text-sm font-bold">Tableau d&apos;exécution budgétaire</p>
          <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Rubrique</th><th className={th}>Budget (1)</th><th className={th}>Réalisé antérieur</th><th className={th}>Décaissement (2)</th><th className={th}>Engagement (3)</th><th className={th}>Réalisation cumulée (4)</th><th className={th}>Crédit disponible (5 = 1 − 4)</th><th className={th}>Exécution (4 / 1)</th></tr></thead>
            <tbody>{d.execution.lignes.map((l) => <tr key={l.code} className="border-b border-border"><td className="p-2">{l.code}</td><td className="p-2">{l.libelle}</td><td className={th}>{f(l.budget)}</td><td className={th}>{f(l.cumulAnterieur)}</td><td className={th}>{f(l.decaissement)}</td><td className={th}>{f(l.engagement)}</td><td className={th}>{f(l.realisation)}</td><td className={`${th} ${l.disponible < 0 ? "font-bold text-[#B91C1C]" : ""}`}>{f(l.disponible)}</td><td className={th}>{l.taux} %</td></tr>)}
              <tr className="bg-muted/50 font-bold"><td className="p-2" colSpan={2}>TOTAL</td><td className={th}>{f(d.execution.total.budget)}</td><td className={th}>{f(d.execution.total.cumulAnterieur)}</td><td className={th}>{f(d.execution.total.decaissement)}</td><td className={th}>{f(d.execution.total.engagement)}</td><td className={th}>{f(d.execution.total.realisation)}</td><td className={th}>{f(d.execution.total.disponible)}</td><td className={th}>{d.execution.total.taux} %</td></tr></tbody></table></div>
        <div className="overflow-x-auto"><div className="mb-2 flex flex-wrap items-center gap-3"><p className="text-sm font-bold">Tableau de réconciliation de trésorerie</p>
          <label className="text-xs print:hidden">Paiements en instance (chèques émis non débités) <input value={enInstance} onChange={(e) => setEnInstance(e.target.value)} placeholder="0" className="ml-1 w-28 rounded-lg border border-border bg-background px-2 py-1 text-right" /></label></div>
          <table className="w-full text-sm"><tbody>{d.reconciliation.map((l, i) => <tr key={i} className={`border-b border-border ${l.ref === "G" || !l.ref ? "bg-muted/50 font-bold" : ""}`}><td className="p-2 text-xs text-muted-foreground">{l.ref}</td><td className="p-2">{l.libelle}</td><td className={th}>{f(l.montant)}</td></tr>)}</tbody></table></div>
        <p className="text-xs text-muted-foreground">Calculés sur les écritures rattachées au projet. Ressources : encaissements classés par contrepartie (16 et 4 : bailleurs ; 163 : contrepartie de l&apos;État ; autres : autres fonds). Modèles du SYCEBNL, chapitre 3 ; à faire valider avec le bailleur et un praticien.</p>
      </>}
    </div>
  );
}
