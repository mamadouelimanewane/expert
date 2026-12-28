"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";
import { confirmer } from "@/components/ui/Confirmation";

type Alerte = { code: string; niveau: "CRITIQUE" | "ATTENTION" | "INFO"; titre: string; detail: string; reference?: string };
type Cadrage = { code: string; titre: string; unite: "%" | "jours"; valeurN: number | null; valeurN1: number | null; reference: number | null; origineReference: "N-1" | "PARAMETRE" | null; base: number; montant: number; attendu: number | null; ecart: number | null; statut: "OK" | "ECART" | "INFO"; commentaire: string };
type EcrRef = { id: string; montant: number; date?: string; journal?: string; piece?: string | null; libelle?: string };
type Test = { code: string; titre: string; description: string; nombre: number; montant: number; ecritures: EcrRef[] };
type LigneAj = { compte: string; libelle?: string; debit: number; credit: number };
type Aj = { id: string; libelle: string; nature: string; cycle: string | null; statut: "PROPOSE" | "ACCEPTE" | "REFUSE"; motif: string | null; lignes: LigneAj[]; ecritureId: string | null; impact: { resultat: number; capitauxPropres: number } };
type Donnees = {
  exercice: number;
  seuils: { seuilSignification: number; seuilInsignifiant: number };
  formeJuridique: string | null;
  agregats: { capitalSocial: number; capitauxPropres: number; resultat: number; fondsRoulement: number; tresorerieNette: number; caf: number };
  alertes: Alerte[];
  cadrages: Cadrage[];
  tests: { tests: Test[]; priorites: (EcrRef & { tests: string[] })[]; ecrituresAnalysees: number; manuelles: number };
  benford: { total: number; chiffres: { chiffre: number; observe: number; frequence: number; attendu: number }[]; mad: number; conformite: string };
  synthese: { corriges: { nombre: number; resultat: number }; nonCorriges: { nombre: number; resultat: number; capitauxPropres: number; clairementInsignifiants: number }; rapportSeuil: number | null; niveau: string; conclusion: string };
  ajustements: Aj[];
  controleInterne?: { code: string; libelle: string; niveau: string; faiblesses: number; repondues: number; total: number }[];
};

const COULEUR_ALERTE = { CRITIQUE: "border-red-300 bg-red-50 text-red-900", ATTENTION: "border-amber-300 bg-amber-50 text-amber-900", INFO: "border-slate-200 bg-slate-50 text-slate-800" };
const LIBELLE_NATURE: Record<string, string> = { FACTUELLE: "Factuelle", JUGEMENT: "De jugement", EXTRAPOLEE: "Extrapolée" };
const LIBELLE_STATUT: Record<string, string> = { PROPOSE: "Proposé", ACCEPTE: "Accepté (écriture brouillon)", REFUSE: "Refusé par la direction" };
const LIBELLE_BENFORD: Record<string, string> = { ECHANTILLON_INSUFFISANT: "Échantillon insuffisant (moins de 300 montants)", CONFORMITE_ETROITE: "Conformité étroite", CONFORMITE_ACCEPTABLE: "Conformité acceptable", CONFORMITE_MARGINALE: "Conformité marginale", NON_CONFORME: "Non conforme : à analyser" };
const COULEUR_NIVEAU: Record<string, string> = { A_FIXER: "bg-slate-100 text-slate-800", SOUS_SEUIL: "bg-emerald-50 text-emerald-900", PROCHE: "bg-amber-50 text-amber-900", AU_DESSUS: "bg-red-50 text-red-900" };
const val = (v: number | null, u: string) => (v === null ? "—" : `${v.toLocaleString("fr-FR")}${u === "%" ? " %" : " j"}`);
const ligneVide = (): LigneAj => ({ compte: "", libelle: "", debit: 0, credit: 0 });

/** Synthèse de révision : alertes juridiques, cadrages, tests sur les écritures, ajustements proposés et conclusion. */
export default function OngletSyntheseRevision({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement?: () => void }) {
  const [d, setD] = useState<Donnees | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [nouveau, setNouveau] = useState({ libelle: "", nature: "FACTUELLE", cycle: "", lignes: [ligneVide(), ligneVide()] });
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/synthese-revision?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => { const r = await appelApi("/api/compta/synthese-revision", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (r) { signaler({ ok: true, texte: ok }); void charger(); surChangement?.(); } return r; };

  if (!d) return <p className="text-sm text-slate-500">Chargement de la synthèse…</p>;
  const totD = nouveau.lignes.reduce((s, l) => s + (l.debit || 0), 0), totC = nouveau.lignes.reduce((s, l) => s + (l.credit || 0), 0);
  const s = d.synthese;

  return (
    <div className="space-y-4 text-sm">
      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Alertes juridiques et continuité d&apos;exploitation — {d.exercice}</h3>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          {[["Capital social", d.agregats.capitalSocial], ["Capitaux propres", d.agregats.capitauxPropres], ["Résultat", d.agregats.resultat], ["Fonds de roulement", d.agregats.fondsRoulement], ["Trésorerie nette", d.agregats.tresorerieNette], ["CAF estimée", d.agregats.caf]].map(([l, v]) => (
            <div key={l as string} className="rounded bg-slate-50 p-2"><p className="text-[11px] text-slate-500">{l}</p><p className={`font-bold tabular-nums ${(v as number) < 0 ? "text-red-700" : ""}`}>{fmt(v as number) || "0"}</p></div>
          ))}
        </div>
        {!d.formeJuridique && <p className="text-xs text-amber-800">Forme juridique non renseignée sur la fiche du dossier : l&apos;alerte sur la moitié du capital ne peut pas être appréciée complètement.</p>}
        <ul className="space-y-2">{d.alertes.map((a) => (
          <li key={a.code} className={`rounded border p-2 ${COULEUR_ALERTE[a.niveau]}`}>
            <p className="font-semibold">{a.titre}</p><p className="text-xs">{a.detail}</p>{a.reference && <p className="mt-1 text-[11px] opacity-80">Référence : {a.reference}</p>}
          </li>))}</ul>
        <p className="text-[11px] text-slate-500">Capitaux propres : comptes 10 à 15 et résultat de l&apos;exercice en cours. Indicateurs d&apos;aide au jugement, à confirmer par le praticien ; ils ne remplacent pas l&apos;appréciation de la continuité d&apos;exploitation.</p>
      </section>

      {d.controleInterne && (
        <section className="rounded border border-slate-200 p-3 space-y-1">
          <h3 className="font-semibold">Contrôle interne</h3>
          <div className="flex flex-wrap gap-2 text-xs">{d.controleInterne.map((c) => <span key={c.code} className={`rounded px-2 py-0.5 ${c.niveau === "ELEVE" ? "bg-red-100 text-red-800" : c.niveau === "MODERE" ? "bg-amber-100 text-amber-800" : c.niveau === "FAIBLE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{c.libelle} : {c.niveau === "NON_EVALUE" ? "non évalué" : `${c.faiblesses} faiblesse(s)`}</span>)}</div>
          <p className="text-[11px] text-slate-500">Questionnaires dans l&apos;onglet « Contrôle interne ». Un risque de contrôle élevé sur un cycle appelle des tests de détail plus étendus.</p>
        </section>
      )}

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Cadrages de cohérence</h3>
        <p className="text-xs text-slate-600">Chaque grandeur est rapprochée de sa base. L&apos;écart en montant (réel − base × taux de référence) est signalé quand il dépasse la tolérance et le seuil de signification{d.seuils.seuilSignification ? ` (${fmt(d.seuils.seuilSignification)})` : " (non fixé : tout écart hors tolérance est signalé)"}.</p>
        {d.cadrages.length === 0 ? <p className="text-xs text-slate-500">Pas de données suffisantes dans les écritures validées de l&apos;exercice.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th>Cadrage</th><th className="text-right">{d.exercice}</th><th className="text-right">{d.exercice - 1}</th><th className="text-right">Référence</th><th className="text-right">Montant réel</th><th className="text-right">Attendu</th><th className="text-right">Écart</th><th></th></tr></thead>
            <tbody>{d.cadrages.map((c) => (
              <tr key={c.code} className="border-t border-slate-100 align-top" title={c.commentaire}>
                <td className="py-1">{c.titre}<p className="text-[11px] text-slate-500">{c.commentaire}</p></td>
                <td className="text-right">{val(c.valeurN, c.unite)}</td><td className="text-right">{val(c.valeurN1, c.unite)}</td>
                <td className="text-right">{val(c.reference, c.unite)}{c.origineReference === "PARAMETRE" && <span className="block text-[10px] text-slate-500">taux normal</span>}</td>
                <td className="text-right">{fmt(c.montant)}</td><td className="text-right">{c.attendu === null ? "—" : fmt(c.attendu)}</td><td className="text-right">{c.ecart === null ? "—" : fmt(c.ecart)}</td>
                <td>{c.statut === "ECART" ? <span className="rounded bg-red-100 px-1.5 text-red-800">Écart</span> : c.statut === "OK" ? <span className="rounded bg-emerald-100 px-1.5 text-emerald-800">Cohérent</span> : <span className="rounded bg-slate-100 px-1.5 text-slate-600">À apprécier</span>}</td>
              </tr>))}</tbody></table></div>
        )}
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold">Tests sur les écritures à risque</h3>
        <p className="text-xs text-slate-600">{d.tests.ecrituresAnalysees} écritures validées analysées, dont {d.tests.manuelles} saisies manuellement. Seules les écritures d&apos;un montant au moins égal au seuil des anomalies insignifiantes{d.seuils.seuilInsignifiant ? ` (${fmt(d.seuils.seuilInsignifiant)})` : ""} sont retenues.</p>
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Test</th><th className="text-right">Écritures</th><th className="text-right">Montant</th><th></th></tr></thead>
          <tbody>{d.tests.tests.map((t) => (
            <Fragment key={t.code}>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1"><span className="font-medium">{t.titre}</span><p className="text-[11px] text-slate-500">{t.description}</p></td>
                <td className="text-right">{t.nombre}</td><td className="text-right">{fmt(t.montant)}</td>
                <td className="text-right">{t.nombre > 0 && <button type="button" className="text-emerald-700 underline" onClick={() => setOuvert(ouvert === t.code ? null : t.code)}>{ouvert === t.code ? "Masquer" : "Voir"}</button>}</td>
              </tr>
              {ouvert === t.code && <tr><td colSpan={4} className="bg-slate-50 p-2">
                <table className="w-full text-[11px]"><tbody>{t.ecritures.map((e) => <tr key={e.id} className="border-t border-slate-200"><td>{e.date?.slice(0, 10)}</td><td>{e.journal}</td><td>{e.piece}</td><td>{e.libelle}</td><td className="text-right">{fmt(e.montant)}</td></tr>)}</tbody></table>
                {t.nombre > t.ecritures.length && <p className="text-[11px] text-slate-500">Les {t.ecritures.length} plus importantes sur {t.nombre}.</p>}
              </td></tr>}
            </Fragment>))}</tbody></table>
        {d.tests.priorites.some((p) => p.tests.length > 1) && (
          <div><p className="text-xs font-semibold">À examiner en priorité (plusieurs tests déclenchés)</p>
            <table className="w-full text-[11px]"><tbody>{d.tests.priorites.filter((p) => p.tests.length > 1).map((p) => <tr key={p.id} className="border-t border-slate-100"><td>{p.date?.slice(0, 10)}</td><td>{p.journal} {p.piece}</td><td>{p.libelle}</td><td className="text-right">{fmt(p.montant)}</td><td className="text-right text-red-700">{p.tests.length} tests</td></tr>)}</tbody></table></div>
        )}
        <div>
          <p className="text-xs font-semibold">Premier chiffre des montants (loi de Benford) : {LIBELLE_BENFORD[d.benford.conformite] ?? d.benford.conformite}{d.benford.total >= 300 && ` — écart moyen ${d.benford.mad.toLocaleString("fr-FR")}`}</p>
          {d.benford.total > 0 && <div className="mt-1 flex items-end gap-1 h-20">{d.benford.chiffres.map((c) => (
            <div key={c.chiffre} className="flex flex-1 flex-col items-center justify-end h-full" title={`${c.chiffre} : ${c.frequence} % observé, ${c.attendu} % attendu`}>
              <div className="relative w-full flex items-end justify-center h-full">
                <div className="w-1/2 bg-emerald-500" style={{ height: `${Math.min(100, c.frequence * 2.5)}%` }} />
                <div className="w-1/2 bg-slate-300" style={{ height: `${Math.min(100, c.attendu * 2.5)}%` }} />
              </div>
              <span className="text-[10px]">{c.chiffre}</span>
            </div>))}</div>}
          <p className="text-[11px] text-slate-500">Vert : fréquence observée ; gris : fréquence attendue. Un écart ne prouve rien à lui seul : il oriente les sondages.</p>
        </div>
      </section>

      <section className="rounded border border-slate-200 p-3 space-y-3">
        <h3 className="font-semibold">Ajustements proposés et anomalies non corrigées</h3>
        <div className={`rounded p-2 ${COULEUR_NIVEAU[s.niveau] ?? ""}`}>
          <div className="grid gap-2 sm:grid-cols-4 text-xs">
            <div><p className="text-[11px] opacity-70">Corrigés</p><p className="font-bold">{s.corriges.nombre} · {fmt(s.corriges.resultat) || "0"} sur le résultat</p></div>
            <div><p className="text-[11px] opacity-70">Non corrigés — résultat</p><p className="font-bold">{s.nonCorriges.nombre} · {fmt(s.nonCorriges.resultat) || "0"}</p></div>
            <div><p className="text-[11px] opacity-70">Non corrigés — capitaux propres</p><p className="font-bold">{fmt(s.nonCorriges.capitauxPropres) || "0"}</p></div>
            <div><p className="text-[11px] opacity-70">Rapport au seuil</p><p className="font-bold">{s.rapportSeuil === null ? "seuil non fixé" : `${s.rapportSeuil.toLocaleString("fr-FR")} %`}</p></div>
          </div>
          <p className="mt-2 text-xs">{s.conclusion}</p>
          {s.nonCorriges.clairementInsignifiants > 0 && <p className="text-[11px] opacity-80">Dont {s.nonCorriges.clairementInsignifiants} clairement insignifiant(s), conservé(s) dans le cumul.</p>}
        </div>

        {d.ajustements.length > 0 && (
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Ajustement</th><th>Nature</th><th>Écriture proposée</th><th className="text-right">Résultat</th><th className="text-right">Capitaux propres</th><th>Statut</th><th></th></tr></thead>
            <tbody>{d.ajustements.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 align-top">
                <td className="py-1">{a.libelle}{a.cycle && <span className="block text-[11px] text-slate-500">{a.cycle}</span>}{a.motif && <span className="block text-[11px] text-amber-800">Motif : {a.motif}</span>}</td>
                <td>{LIBELLE_NATURE[a.nature] ?? a.nature}</td>
                <td className="text-[11px]">{a.lignes.map((l, i) => <div key={i}>{l.compte} {l.debit ? `D ${fmt(l.debit)}` : `C ${fmt(l.credit)}`}</div>)}</td>
                <td className="text-right">{fmt(a.impact.resultat) || "0"}</td><td className="text-right">{fmt(a.impact.capitauxPropres) || "0"}</td>
                <td>{LIBELLE_STATUT[a.statut]}</td>
                <td className="space-x-1 whitespace-nowrap">
                  {a.statut !== "ACCEPTE" && <button type="button" className="rounded bg-emerald-700 px-2 py-0.5 text-white" onClick={() => poster({ action: "accepter", id: a.id }, "Ajustement accepté : écriture brouillon créée au journal des opérations diverses, à la date de clôture.")}>Accepter</button>}
                  {a.statut === "PROPOSE" && <button type="button" className="rounded border border-slate-300 px-2 py-0.5" onClick={() => { const motif = window.prompt("Motif du refus par la direction :"); if (motif && motif.trim().length >= 3) void poster({ action: "refuser", id: a.id, motif }, "Ajustement refusé : il entre dans les anomalies non corrigées."); }}>Refuser</button>}
                  {a.statut === "REFUSE" && <button type="button" className="rounded border border-slate-300 px-2 py-0.5" onClick={() => poster({ action: "rouvrir", id: a.id }, "Ajustement rouvert.")}>Rouvrir</button>}
                  {a.statut !== "ACCEPTE" && <button type="button" className="text-red-700 underline" onClick={async () => { if ((await confirmer("Supprimer cet ajustement ?"))) void poster({ action: "supprimer", id: a.id }, "Ajustement supprimé."); }}>Supprimer</button>}
                </td>
              </tr>))}</tbody></table>
        )}

        <div className="rounded border border-dashed border-slate-300 p-2 space-y-2">
          <p className="text-xs font-semibold">Proposer un ajustement</p>
          <div className="flex flex-wrap gap-2">
            <input className={`${champ} flex-1 min-w-56`} placeholder="Libellé (ex. facture fournisseur de décembre non comptabilisée)" value={nouveau.libelle} onChange={(e) => setNouveau({ ...nouveau, libelle: e.target.value })} />
            <select className={champ} value={nouveau.nature} onChange={(e) => setNouveau({ ...nouveau, nature: e.target.value })}>{Object.entries(LIBELLE_NATURE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className={`${champ} w-40`} placeholder="Cycle (facultatif)" value={nouveau.cycle} onChange={(e) => setNouveau({ ...nouveau, cycle: e.target.value })} />
          </div>
          <table className="text-xs"><thead><tr className="text-left text-slate-500"><th>Compte</th><th>Libellé</th><th>Débit</th><th>Crédit</th></tr></thead>
            <tbody>{nouveau.lignes.map((l, i) => (
              <tr key={i}>
                <td><input className={`${champ} w-28`} value={l.compte} onChange={(e) => setNouveau({ ...nouveau, lignes: nouveau.lignes.map((x, j) => (j === i ? { ...x, compte: e.target.value.trim() } : x)) })} /></td>
                <td><input className={`${champ} w-56`} value={l.libelle} onChange={(e) => setNouveau({ ...nouveau, lignes: nouveau.lignes.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)) })} /></td>
                <td><input type="number" min={0} className={`${champ} w-28`} value={l.debit || ""} onChange={(e) => setNouveau({ ...nouveau, lignes: nouveau.lignes.map((x, j) => (j === i ? { ...x, debit: Number(e.target.value), credit: 0 } : x)) })} /></td>
                <td><input type="number" min={0} className={`${champ} w-28`} value={l.credit || ""} onChange={(e) => setNouveau({ ...nouveau, lignes: nouveau.lignes.map((x, j) => (j === i ? { ...x, credit: Number(e.target.value), debit: 0 } : x)) })} /></td>
              </tr>))}
              <tr className="text-slate-600"><td colSpan={2} className="text-right pr-2">Totaux</td><td>{fmt(totD)}</td><td>{fmt(totC)}</td></tr>
            </tbody></table>
          <div className="flex gap-2">
            <button type="button" className="rounded border border-slate-300 px-2 py-1 text-xs" disabled={nouveau.lignes.length >= 20} onClick={() => setNouveau({ ...nouveau, lignes: [...nouveau.lignes, ligneVide()] })}>Ajouter une ligne</button>
            <button type="button" className="rounded bg-slate-800 px-3 py-1 text-xs text-white disabled:opacity-50" disabled={!nouveau.libelle.trim() || Math.abs(totD - totC) > 0.005 || totD <= 0} onClick={async () => {
              const r = await poster({ action: "creer", exercice, libelle: nouveau.libelle, nature: nouveau.nature, cycle: nouveau.cycle || undefined, lignes: nouveau.lignes.filter((l) => l.compte && (l.debit || l.credit)) }, "Ajustement proposé.");
              if (r) setNouveau({ libelle: "", nature: "FACTUELLE", cycle: "", lignes: [ligneVide(), ligneVide()] });
            }}>Proposer</button>
            {Math.abs(totD - totC) > 0.005 && <span className="text-xs text-amber-700">Écart débit/crédit : {fmt(totD - totC)}</span>}
          </div>
          <p className="text-[11px] text-slate-500">Accepter génère l&apos;écriture en brouillon (journal OD, date de clôture) : elle reste à valider dans le journal. Un ajustement refusé par la direction reste dans le cumul des anomalies non corrigées. Accepter ou refuser est réservé à l&apos;expert.</p>
        </div>
      </section>
    </div>
  );
}
