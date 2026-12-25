"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";

type Anom = { numerotation: { prefixe: string; manquants: number[]; premier: number; dernier: number; doublons: number[] }[]; weekend: { id: string; ref: string }[]; nbWeekend: number; tardives: { id: string; ref: string; saisieLe: string }[]; nbTardives: number; montantsRonds: { compte: string; montant: number; occurrences: number }[]; doublons: { tiers: string; montant: number; refs: string[] }[] };
type H = { tresorerieInitiale: number; croissancePct: number; delaiClientsJours: number; delaiFournisseursJours: number; tauxTVA: number; investissements: { mois: number; montant: number; libelle: string }[]; financements: { mois: number; montant: number; libelle: string }[]; remboursementsMensuels: number };
type Prev = { mois: string; encaissements: number; financements: number; achats: number; autresDecaissements: number; investissements: number; flux: number; solde: number; reel: number | null; ecart: number | null };
type Projet = { id: string; code: string; intitule: string; bailleur: string; budgetTotal: number; realiseTotal: number; tauxExecution: number | null; tempsEcoule: number | null; nonRattache: number; rubriques: { rubrique: string; libelle: string; montant: number; realise: number; taux: number | null; depassement: boolean }[] };
type Candidat = { cle: string; type: string; nom: string; compte: string; email: string | null; solde: number };
type Demande = { id: string; type: string; tiersNom: string; statut: string; soldeAttendu: number | null; soldeConfirme: number | null; ecart: number | null };

/** Contrôles d'anomalies, budget de trésorerie sur 12 mois, suivi par financement et circularisation des tiers. */
export default function OngletControlesBudget({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [a, setA] = useState<Anom | null>(null);
  const [b, setB] = useState<{ hypotheses: H; prevision: Prev[]; baseDisponible: boolean } | null>(null);
  const [h, setH] = useState<H | null>(null);
  const [projets, setProjets] = useState<Projet[]>([]);
  const [dateC, setDateC] = useState(`${exercice}-12-31`);
  const [seuil, setSeuil] = useState(1_000_000);
  const [circ, setCirc] = useState<{ emailConfigure: boolean; candidats: Candidat[]; demandes: Demande[]; couverture: Record<string, number> } | null>(null);
  const [choix, setChoix] = useState<Record<string, string>>({});
  const charger = useCallback(async () => {
    const [x, y, z] = await Promise.all([appelApi(`/api/compta/anomalies?clientId=${clientId}&exercice=${exercice}`, signaler), appelApi(`/api/compta/budget-tresorerie?clientId=${clientId}&exercice=${exercice}`, signaler), appelApi(`/api/compta/financements?clientId=${clientId}`, signaler)]);
    if (x) setA(x); if (y) { setB(y); setH(y.hypotheses); } if (z) setProjets(z.projets);
  }, [clientId, exercice, signaler]);
  const chargerCirc = useCallback(async () => { const c = await appelApi(`/api/compta/circularisation?clientId=${clientId}&date=${dateC}&seuil=${seuil}`, signaler); if (c) setCirc(c); }, [clientId, dateC, seuil, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  useEffect(() => { void chargerCirc(); }, [chargerCirc]);
  const nb = a ? a.numerotation.length + (a.nbWeekend ? 1 : 0) + (a.nbTardives ? 1 : 0) + a.montantsRonds.length + a.doublons.length : 0;
  const champH = (k: keyof H, l: string) => h && <label className="text-xs">{l}<br /><input type="number" className={`${champ} w-28`} value={h[k] as number} onChange={(e) => setH({ ...h, [k]: Number(e.target.value) })} /></label>;

  return (
    <div className="space-y-6 text-sm">
      <section className="space-y-1">
        <h3 className="font-semibold">Contrôles d&apos;anomalies {exercice} {a && <span className={nb ? "text-amber-700" : "text-emerald-700"}>— {nb ? `${nb} signal(aux) à examiner` : "aucun signal"}</span>}</h3>
        {a && <ul className="text-xs space-y-1 list-disc pl-5">
          {a.numerotation.map((n) => <li key={n.prefixe}>Factures de vente « {n.prefixe}… » ({n.premier} à {n.dernier}) : {n.manquants.length ? `numéros manquants ${n.manquants.slice(0, 20).join(", ")}${n.manquants.length > 20 ? "…" : ""}` : ""}{n.doublons.length ? ` doublons ${n.doublons.join(", ")}` : ""}</li>)}
          {a.nbWeekend > 0 && <li>{a.nbWeekend} écriture(s) datée(s) un samedi ou un dimanche : {a.weekend.slice(0, 5).map((w) => w.ref).join(" ; ")}{a.nbWeekend > 5 ? "…" : ""}</li>}
          {a.nbTardives > 0 && <li>{a.nbTardives} écriture(s) saisie(s) après la clôture de l&apos;exercice : {a.tardives.slice(0, 5).map((w) => w.ref).join(" ; ")}{a.nbTardives > 5 ? "…" : ""}</li>}
          {a.montantsRonds.map((m) => <li key={m.compte + m.montant}>Montant rond {fmt(m.montant)} passé {m.occurrences} fois sur le compte {m.compte}</li>)}
          {a.doublons.map((d, i) => <li key={i} className="text-red-700">Doublon probable : {d.tiers}, {fmt(d.montant)} — {d.refs.join(" et ")}</li>)}
        </ul>}
      </section>

      <section className="space-y-2">
        <div className="flex gap-3 items-center"><h3 className="font-semibold">Budget de trésorerie sur 12 mois</h3>{b && <button className="text-xs underline" onClick={() => void exporterXlsx(`Budget de trésorerie ${exercice}.xlsx`, [{ nom: "Budget", lignes: [["Mois", "Encaissements", "Financements", "Achats", "Autres décaissements", "Investissements", "Flux", "Solde prévu", "Solde réel", "Écart"], ...b.prevision.map((p) => [p.mois, p.encaissements, p.financements, p.achats, p.autresDecaissements, p.investissements, p.flux, p.solde, p.reel, p.ecart])] }])}>Exporter en Excel</button>}</div>
        {b && !b.baseDisponible && <p className="text-xs text-amber-700">Pas d&apos;exercice {exercice - 1} validé dans la plateforme : la base mensuelle est vide, saisissez les hypothèses ou reprenez l&apos;exercice précédent.</p>}
        {h && <div className="flex flex-wrap gap-2 items-end">{champH("tresorerieInitiale", "Trésorerie initiale")}{champH("croissancePct", "Croissance annuelle (%)")}{champH("delaiClientsJours", "Délai clients (j)")}{champH("delaiFournisseursJours", "Délai fournisseurs (j)")}{champH("remboursementsMensuels", "Remboursements / mois")}
          <button className="text-xs underline" onClick={() => setH({ ...h, investissements: [...h.investissements, { mois: 1, montant: 0, libelle: "" }] })}>+ investissement</button>
          <button className="text-xs underline" onClick={() => setH({ ...h, financements: [...h.financements, { mois: 1, montant: 0, libelle: "" }] })}>+ financement</button>
          <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={async () => { if (await appelApi("/api/compta/budget-tresorerie", signaler, { method: "PUT", body: JSON.stringify({ clientId, exercice, hypotheses: h }) })) { signaler({ ok: true, texte: "Hypothèses enregistrées." }); void charger(); } }}>Recalculer</button></div>}
        {h && [...h.investissements.map((x, i) => ({ x, i, k: "investissements" as const })), ...h.financements.map((x, i) => ({ x, i, k: "financements" as const }))].map(({ x, i, k }) => <div key={k + i} className="flex gap-2 text-xs items-center"><span className="w-24">{k === "investissements" ? "Investissement" : "Financement"}</span><input className={`${champ} w-40`} placeholder="libellé" value={x.libelle} onChange={(e) => setH({ ...h, [k]: h[k].map((y, j) => (j === i ? { ...y, libelle: e.target.value } : y)) })} />mois <input type="number" min={1} max={12} className={`${champ} w-14`} value={x.mois} onChange={(e) => setH({ ...h, [k]: h[k].map((y, j) => (j === i ? { ...y, mois: Number(e.target.value) } : y)) })} /><input type="number" className={`${champ} w-28`} value={x.montant} onChange={(e) => setH({ ...h, [k]: h[k].map((y, j) => (j === i ? { ...y, montant: Number(e.target.value) } : y)) })} /><button className="underline text-red-600" onClick={() => setH({ ...h, [k]: h[k].filter((_, j) => j !== i) })}>retirer</button></div>)}
        {b && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Mois</th><th className="text-right">Encaissements</th><th className="text-right">Décaissements</th><th className="text-right">Flux</th><th className="text-right">Solde prévu</th><th className="text-right">Solde réel</th><th className="text-right">Écart</th></tr></thead>
          <tbody>{b.prevision.map((p) => <tr key={p.mois} className="border-t border-slate-100"><td>{p.mois}</td><td className="text-right">{fmt(p.encaissements + p.financements)}</td><td className="text-right">{fmt(p.achats + p.autresDecaissements + p.investissements)}</td><td className={`text-right ${p.flux < 0 ? "text-red-700" : ""}`}>{fmt(p.flux) || 0}</td><td className={`text-right font-medium ${p.solde < 0 ? "text-red-700" : ""}`}>{fmt(p.solde) || 0}</td><td className="text-right">{p.reel !== null ? fmt(p.reel) || 0 : "—"}</td><td className="text-right">{p.ecart !== null ? fmt(p.ecart) || 0 : "—"}</td></tr>)}</tbody></table>}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Suivi par financement</h3>
        {!projets.length ? <p className="text-xs text-slate-500">Aucun projet financé pour ce dossier (module ONG et projets). Une fois créé, ventilez les dépenses du journal sur la section analytique « FINANCEMENT » au code du projet.</p> : projets.map((p) => <div key={p.id} className="rounded border border-slate-200 p-2 text-xs space-y-1">
          <div><strong>{p.code} — {p.intitule}</strong> ({p.bailleur}) · budget {fmt(p.budgetTotal) || 0} · réalisé {fmt(p.realiseTotal) || 0} · exécution {p.tauxExecution ?? "—"} %{p.tempsEcoule !== null && ` pour ${p.tempsEcoule} % du temps écoulé`}{p.nonRattache ? ` · ${fmt(p.nonRattache)} de dépenses sans rubrique` : ""}</div>
          {p.rubriques.length > 0 && <table className="w-full"><tbody>{p.rubriques.map((r) => <tr key={r.rubrique} className={r.depassement ? "text-red-700" : ""}><td>{r.rubrique}</td><td>{r.libelle}</td><td className="text-right">{fmt(r.montant)}</td><td className="text-right">{fmt(r.realise) || 0}</td><td className="text-right">{r.taux ?? "—"} %</td></tr>)}</tbody></table>}
          <button className="underline" onClick={() => void exporterXlsx(`Rapport financier ${p.code}.xlsx`, [{ nom: "Exécution", lignes: [["Projet", `${p.code} — ${p.intitule}`], ["Bailleur", p.bailleur], [], ["Rubrique", "Libellé", "Budget", "Réalisé", "Taux (%)"], ...p.rubriques.map((r) => [r.rubrique, r.libelle, r.montant, r.realise, r.taux]), ["", "Dépenses sans rubrique", "", p.nonRattache, ""], ["", "Total", p.budgetTotal, p.realiseTotal, p.tauxExecution]] }])}>Rapport financier (Excel)</button>
        </div>)}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Circularisation des tiers</h3>
        <div className="flex flex-wrap gap-2 items-end"><label className="text-xs">Date d&apos;arrêté<br /><input type="date" className={champ} value={dateC} onChange={(e) => setDateC(e.target.value)} /></label><label className="text-xs">Seuil (solde minimal)<br /><input type="number" className={`${champ} w-32`} value={seuil} onChange={(e) => setSeuil(Number(e.target.value))} /></label></div>
        {circ && <>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Type</th><th>Tiers</th><th className="text-right">Solde au {dateC}</th><th>Adresse e-mail du destinataire</th></tr></thead>
            <tbody>{circ.candidats.slice(0, 100).map((c) => <tr key={c.cle} className="border-t border-slate-100"><td>{c.type.toLowerCase()}</td><td>{c.nom}</td><td className="text-right">{fmt(c.solde)}</td><td><input className={`${champ} w-56`} placeholder="à renseigner pour envoyer" value={choix[c.cle] ?? c.email ?? ""} onChange={(e) => setChoix({ ...choix, [c.cle]: e.target.value })} /></td></tr>)}</tbody></table>
          <div className="flex gap-2">{[false, true].map((envoyer) => <button key={String(envoyer)} disabled={envoyer && !circ.emailConfigure} className={`px-3 py-1.5 rounded ${envoyer ? "bg-emerald-600 text-white" : "border"} disabled:opacity-40`} onClick={async () => {
            const demandes = circ.candidats.map((c) => ({ c, email: (choix[c.cle] ?? c.email ?? "").trim() })).filter((x) => /.+@.+\..+/.test(x.email)).map(({ c, email }) => ({ type: c.type, nom: c.nom, email, compte: c.compte, solde: c.solde }));
            if (!demandes.length) { signaler({ ok: false, texte: "Renseignez au moins une adresse e-mail." }); return; }
            const d = await appelApi("/api/compta/circularisation", signaler, { method: "POST", body: JSON.stringify({ clientId, date: dateC, envoyer, demandes }) });
            if (d) { signaler({ ok: !d.erreurs.length, texte: `${d.creees} demande(s) créée(s)${envoyer ? `, ${d.envoyees} envoyée(s)` : " (non envoyées)"}.${d.erreurs.length ? ` Échecs : ${d.erreurs.join(", ")}` : ""}` }); void chargerCirc(); }
          }}>{envoyer ? "Créer et envoyer" : "Créer sans envoyer"}</button>)}</div>
          {!circ.emailConfigure && <p className="text-xs text-amber-700">L&apos;envoi d&apos;e-mails n&apos;est pas configuré : les demandes peuvent être créées puis envoyées plus tard depuis le module d&apos;audit.</p>}
          {circ.demandes.length > 0 && <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Tiers</th><th>Statut</th><th className="text-right">Solde attendu</th><th className="text-right">Confirmé</th><th className="text-right">Écart</th></tr></thead><tbody>{circ.demandes.map((d) => <tr key={d.id} className="border-t border-slate-100"><td>{d.tiersNom}</td><td>{({ A_ENVOYER: "à envoyer", ENVOYEE: "envoyée", CONFIRMEE: "confirmée", ECART: "écart signalé", ANNULEE: "annulée" } as Record<string, string>)[d.statut] ?? d.statut}</td><td className="text-right">{fmt(d.soldeAttendu ?? 0)}</td><td className="text-right">{d.soldeConfirme !== null ? fmt(d.soldeConfirme) : "—"}</td><td className={`text-right ${d.ecart ? "text-red-700" : ""}`}>{d.ecart !== null ? fmt(d.ecart) || 0 : "—"}</td></tr>)}</tbody></table>}
        </>}
      </section>
    </div>
  );
}
