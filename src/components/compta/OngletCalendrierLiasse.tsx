"use client";

import { useCallback, useEffect, useState } from "react";
import { LIBELLES_ETAT, type EtatEcheance } from "@/lib/compta/calendrier";
import { appelApi, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";

type Ech = { code: string; titre: string; type: string; periode: string; echeance: string; etat: EtatEcheance; montant: number | null; brouillons: number; moisVerrouille: boolean | null; source: string };
type Poste = { codePoste: string; intitulePoste: string; montantBrut: number; amortissementsProvisions: number; montantNet: number; comptesAssocies: string[] };
type Liasse = { balanceEquilibree: boolean; ecartBalance: number; postesBilanActif: Poste[]; postesBilanPassif: Poste[]; postesCompteResultat: Poste[]; totalActifNetLiasse: number; totalPassifLiasse: number; resultatNetLiasse: number; anomaliesImputation: { code: string; compte: string; severite: string; message: string }[]; tauxCouvertureComptes: number };
const COULEUR: Record<EtatEcheance, string> = { DEPOSEE: "text-emerald-700", PREPAREE: "text-sky-700", A_PREPARER: "text-amber-700 font-semibold", EN_RETARD: "text-red-700 font-semibold", A_VENIR: "text-slate-500" };

export default function OngletCalendrierLiasse({ clientId, exercice, signaler, ouvrirDeclarations }: { clientId: string; exercice: number; signaler: (m: Message) => void; ouvrirDeclarations: () => void }) {
  const [ech, setEch] = useState<Ech[]>([]);
  const [l, setL] = useState<{ liasse: Liasse; liasseN1: Liasse | null; brouillons: number; avertissement: string } | null>(null);
  const charger = useCallback(async () => {
    const c = await appelApi(`/api/compta/calendrier?clientId=${clientId}&exercice=${exercice}`, signaler);
    if (c) setEch(c.echeances);
    const r = await fetch(`/api/compta/liasse?clientId=${clientId}&exercice=${exercice}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    setL(r);
  }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const n1 = (liste: Poste[] | undefined, code: string) => liste?.find((p) => p.codePoste === code)?.montantNet;
  const tableau = (titre: string, postes: Poste[], postesN1?: Poste[], total?: number) => (
    <div><h4 className="font-semibold mb-1">{titre}</h4>
      <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Réf.</th><th>Poste</th><th className="text-right">Brut</th><th className="text-right">Amort./dépr.</th><th className="text-right">Net {exercice}</th><th className="text-right">Net {exercice - 1}</th></tr></thead>
        <tbody>{postes.filter((p) => p.montantBrut || p.montantNet).map((p) => <tr key={p.codePoste} className="border-t border-slate-100" title={p.comptesAssocies.join(", ")}><td>{p.codePoste}</td><td>{p.intitulePoste}</td><td className="text-right">{fmt(p.montantBrut) || "—"}</td><td className="text-right">{fmt(p.amortissementsProvisions) || "—"}</td><td className="text-right">{fmt(p.montantNet) || "—"}</td><td className="text-right">{fmt(n1(postesN1, p.codePoste) ?? 0) || "—"}</td></tr>)}
          {total !== undefined && <tr className="border-t font-semibold"><td /><td>Total</td><td /><td /><td className="text-right">{fmt(total) || 0}</td><td /></tr>}</tbody></table></div>
  );
  return (
    <div className="space-y-5 text-sm">
      <section className="space-y-2">
        <div className="flex gap-3 items-center"><h3 className="font-semibold">Calendrier fiscal {exercice}</h3><button className="text-xs underline" onClick={() => { const postes = (t: string, ps: Poste[]) => [[t, "", "", "", ""], ["Réf.", "Poste", "Brut", "Amort./dépr.", "Net"], ...ps.map((p) => [p.codePoste, p.intitulePoste, p.montantBrut, p.amortissementsProvisions, p.montantNet])]; void exporterXlsx(`Calendrier et liasse ${exercice}.xlsx`, [{ nom: "Calendrier fiscal", lignes: [["Échéance", "Obligation", "État", "Montant"], ...ech.map((x) => [new Date(x.echeance).toLocaleDateString("fr-FR"), x.titre, LIBELLES_ETAT[x.etat], x.montant])] }, ...(l ? [{ nom: "Liasse brouillon", lignes: [...postes("Bilan actif", l.liasse.postesBilanActif), [], ...postes("Bilan passif", l.liasse.postesBilanPassif), [], ...postes("Compte de résultat", l.liasse.postesCompteResultat)] }] : [])]); }}>Exporter en Excel</button></div>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Échéance</th><th>Obligation</th><th>État</th><th className="text-right">Montant</th><th>Journal</th></tr></thead>
          <tbody>{ech.map((e) => <tr key={e.code} className="border-t border-slate-100"><td>{new Date(e.echeance).toLocaleDateString("fr-FR")}</td><td title={e.source}>{e.titre}</td><td className={COULEUR[e.etat]}>{LIBELLES_ETAT[e.etat]}</td><td className="text-right">{e.montant !== null ? fmt(e.montant) || 0 : "—"}</td><td>{e.moisVerrouille === null ? "" : `${e.moisVerrouille ? "mois verrouillé" : "mois ouvert"}${e.brouillons ? ` · ${e.brouillons} brouillon(s)` : ""}`}</td></tr>)}</tbody></table>
        <p className="text-xs text-slate-500">Une échéance passe « à préparer » 15 jours avant la date limite si aucun projet n&apos;est enregistré. Préparez les projets de TVA et d&apos;IS dans <button className="underline" onClick={ouvrirDeclarations}>Déclarations &amp; états</button> ; les dates sont celles connues pour le pays et restent à confirmer avec le calendrier officiel de l&apos;année.</p>
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">Brouillon des tableaux de la liasse</h3>
        {!l ? <p className="text-xs text-slate-500">Aucune écriture validée sur l&apos;exercice.</p> : <>
          <p className="text-xs text-amber-700">{l.avertissement}{l.brouillons ? ` ${l.brouillons} écriture(s) en brouillon ne sont pas comprises.` : ""}</p>
          <div className="text-xs">Balance {l.liasse.balanceEquilibree ? "équilibrée" : `déséquilibrée (écart ${fmt(l.liasse.ecartBalance)})`} · comptes reconnus : {l.liasse.tauxCouvertureComptes} % · résultat : <strong>{fmt(l.liasse.resultatNetLiasse) || 0}</strong> · actif net {fmt(l.liasse.totalActifNetLiasse) || 0} / passif {fmt(l.liasse.totalPassifLiasse) || 0}</div>
          {l.liasse.anomaliesImputation.length > 0 && <ul className="text-xs list-disc pl-5">{l.liasse.anomaliesImputation.slice(0, 20).map((a, i) => <li key={i} className={a.severite === "BLOQUANT" ? "text-red-700" : "text-amber-700"}>{a.compte} : {a.message}</li>)}</ul>}
          <div className="grid lg:grid-cols-2 gap-4">{tableau("Bilan — actif", l.liasse.postesBilanActif, l.liasseN1?.postesBilanActif, l.liasse.totalActifNetLiasse)}{tableau("Bilan — passif", l.liasse.postesBilanPassif, l.liasseN1?.postesBilanPassif, l.liasse.totalPassifLiasse)}</div>
          {tableau("Compte de résultat", l.liasse.postesCompteResultat, l.liasseN1?.postesCompteResultat)}
        </>}
      </section>
    </div>
  );
}
