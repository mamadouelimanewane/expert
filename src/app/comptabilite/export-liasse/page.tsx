"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { exporterXlsx } from "@/lib/compta/export-xlsx";
import { feuillesLiasse, type Concordance } from "@/lib/ohada/liasse-dossier";
import type { ReportLine } from "@/lib/ohada/types";
import ArreteEtats from "@/components/compta/ArreteEtats";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type LigneTFT = { code: string; label: string; montant: number };
type Donnees = {
  identification: { raisonSociale: string; nif: string; rccm: string; pays: string; adresse: string; exercice: number; debut: string; fin: string; source: string };
  etats: { actif: ReportLine[]; passif: ReportLine[]; resultat: ReportLine[] };
  tft: { exploitation: LigneTFT[]; investissement: LigneTFT[]; financement: LigneTFT[]; fluxExploitation: number; fluxInvestissement: number; fluxFinancement: number; variationTresorerie: number; tresorerieOuverture: number; tresorerieClotureReelle: number } | null;
  concordance: Concordance[];
  anomalies: string[];
  balance: { numero: string; intitule: string; debit: number; credit: number }[];
  comparatif: boolean;
};
type NoteApi = { numero: string; titre: string; type: string; lignes?: { libelle: string; n?: number; n1?: number | null; valeurs?: number[] }[]; total?: { libelle: string; n: number; n1: number | null }; colonnes?: string[] };

const f0 = (n: number) => (n ? Math.round(n).toLocaleString("fr-FR") : "");
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || c.id;

function Tableau({ titre, lignes, brut, ex }: { titre: string; lignes: ReportLine[]; brut?: boolean; ex: number }) {
  return (
    <section className="rounded border border-slate-200 p-3 break-inside-avoid">
      <h3 className="mb-2 font-semibold">{titre}</h3>
      <table className="w-full text-xs">
        <thead><tr className="text-left text-slate-500"><th className="w-10">Réf.</th><th>Libellé</th>{brut && <><th className="text-right">Brut</th><th className="text-right">Amort./dépréc.</th></>}<th className="text-right">{ex}</th><th className="text-right">{ex - 1}</th></tr></thead>
        <tbody>{lignes.map((l) => (
          <tr key={l.code} className={`border-t border-slate-100 ${l.isTotal || l.isSIG ? "bg-slate-50 font-semibold" : ""}`}>
            <td>{l.code}</td><td>{l.label}</td>
            {brut && <><td className="text-right tabular-nums">{l.isTotal ? "" : f0(l.brutN)}</td><td className="text-right tabular-nums">{l.isTotal ? "" : f0(l.amortN)}</td></>}
            <td className="text-right tabular-nums">{f0(l.netN)}</td><td className="text-right tabular-nums">{f0(l.netN1)}</td>
          </tr>))}</tbody>
      </table>
    </section>
  );
}

/** Liasse SYSCOHADA du dossier : tirée de sa balance, contrôlée, exportable en Excel et imprimable. */
export default function ExportLiassePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const [dgid, setDgid] = useState(false);
  const [infoDgid, setInfoDgid] = useState<string | null>(null);
  const [modeleRequis, setModeleRequis] = useState(false);
  const [modeleCabinet, setModeleCabinet] = useState<{ nom: string; deposeLe: string } | null | undefined>(undefined);
  const [modeleLivre, setModeleLivre] = useState(false);
  useEffect(() => { fetch("/api/comptabilite/liasse-dgid?modele=1").then((r) => r.json()).then((x) => { setModeleCabinet(x.modele ?? null); setModeleLivre(!!x.livre); }).catch(() => setModeleCabinet(null)); }, [infoDgid]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("exercice")) setExercice(Number(q.get("exercice")));
    fetch("/api/clients?limit=200&isActive=true").then((r) => r.json()).then((x) => { const l: Client[] = x.clients ?? x.data ?? []; setClients(l); setClientId(q.get("clientId") || dossierParDefaut(l)); }).catch(() => setErreur("Impossible de charger les dossiers."));
  }, []);

  const charger = useCallback(async () => {
    if (!clientId) return;
    setChargement(true); setErreur(null); setD(null);
    const r = await fetch(`/api/comptabilite/liasse-dossier?clientId=${clientId}&exercice=${exercice}`);
    const x = await r.json().catch(() => ({}));
    setChargement(false);
    if (!r.ok) setErreur(x.error ?? "Erreur."); else setD(x);
  }, [clientId, exercice]);
  useEffect(() => { void charger(); }, [charger]);

  const exporter = async () => {
    if (!d) return;
    // Notes annexes : module Pro ; sans accès, la liasse part sans elles.
    let notes: { numero: string; titre: string; colonnes?: string[]; lignes?: { libelle: string; n?: number; n1?: number; valeurs?: (number | string)[] }[]; texte?: string | null }[] = [];
    try {
      const r = await fetch(`/api/compta/annexe?clientId=${clientId}&exercice=${exercice}`);
      if (r.ok) {
        const a = (await r.json()) as { notes: NoteApi[]; textes: Record<string, string> };
        notes = a.notes.map((n) => ({
          numero: n.numero, titre: n.titre, texte: a.textes?.[n.numero] ?? null,
          ...(n.type === "tableau" ? { colonnes: ["Libellé", ...(n.colonnes ?? [])], lignes: (n.lignes ?? []).map((l) => ({ libelle: l.libelle, valeurs: l.valeurs ?? [] })) } : n.type === "calculee" ? { lignes: [...(n.lignes ?? []), ...(n.total ? [n.total] : [])].map((l) => ({ libelle: l.libelle, n: l.n, n1: l.n1 ?? undefined })) } : {}),
        }));
      }
    } catch { /* notes facultatives */ }
    await exporterXlsx(`Liasse ${d.identification.raisonSociale} ${exercice}.xlsx`, feuillesLiasse({ identification: d.identification, etats: d.etats, tft: d.tft, notes, concordance: d.concordance, balance: d.balance }));
  };

  const modeleDgid = async () => {
    setDgid(true); setInfoDgid(null);
    try {
      const r = await fetch(`/api/comptabilite/liasse-dgid?clientId=${clientId}&exercice=${exercice}`);
      if (!r.ok) { const x = await r.json().catch(() => ({})); if (x.modeleRequis) setModeleRequis(true); setErreur(x.error ?? "Erreur."); return; }
      const manquants = decodeURIComponent(r.headers.get("X-Elements-Non-Places") ?? "");
      const blob = await r.blob();
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Etats financiers DGID ${d?.identification.raisonSociale ?? ""} ${exercice}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
      setInfoDgid(manquants ? `Classeur officiel rempli. Éléments non placés : ${manquants}` : "Classeur officiel de la DGID rempli : page de garde, identification, bilan, compte de résultat, flux de trésorerie et notes chiffrées (6, 7, 11, 17, 18, 20 à 26, 27A, 29), cochées dans la fiche R4.");
    } finally { setDgid(false); }
  };
  const NOMS_ANNEXES = { clients: "Liste des clients", "sous-traitants": "Liste des sous-traitants", amortissements: "Compte d'amortissement", provisions: "Provisions" } as const;
  const annexeDgid = async (annexe: keyof typeof NOMS_ANNEXES) => {
    setErreur(null);
    const r = await fetch(`/api/comptabilite/liasse-dgid?clientId=${clientId}&exercice=${exercice}&annexe=${annexe}`);
    if (!r.ok) { const x = await r.json().catch(() => ({})); setErreur(x.error ?? "Erreur."); return; }
    const info = decodeURIComponent(r.headers.get("X-Info-Annexe") ?? "");
    const manquants = decodeURIComponent(r.headers.get("X-Elements-Non-Places") ?? "");
    const blob = await r.blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${NOMS_ANNEXES[annexe]} ${exercice}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    const suite = annexe === "clients" || annexe === "sous-traitants" ? " Adresses à compléter (non tenues dans la fiche tiers)." : annexe === "amortissements" ? " Le modèle suit une nomenclature d'établissement financier : vérifiez la ventilation (matériel de transport, immeubles hors exploitation)." : "";
    setInfoDgid(`Annexe au modèle DGID : ${info}.${suite}${manquants ? ` Non placé : ${manquants}` : ""}`);
  };
  const modeleSmt = async () => {
    setDgid(true); setInfoDgid(null); setErreur(null);
    try {
      const r = await fetch(`/api/comptabilite/liasse-dgid?clientId=${clientId}&exercice=${exercice}&type=smt`);
      if (!r.ok) { const x = await r.json().catch(() => ({})); setErreur(x.error ?? "Erreur."); return; }
      const manquants = decodeURIComponent(r.headers.get("X-Elements-Non-Places") ?? "");
      const alertes = decodeURIComponent(r.headers.get("X-Alertes") ?? "");
      const blob = await r.blob();
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Etats financiers SMT DGID ${d?.identification.raisonSociale ?? ""} ${exercice}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
      setInfoDgid(`Modèle SMT de la DGID rempli : identification, fiche de dépôt, bilan SMT, compte de résultat SMT, état des créances et des dettes. À compléter : dirigeants, activités, informations obligatoires, état des stocks, suivi du matériel, cases de certification.${alertes ? ` À vérifier : ${alertes}.` : ""}${manquants ? ` Non placé : ${manquants}` : ""}`);
    } finally { setDgid(false); }
  };
  const smtCoteIvoire = async () => {
    setInfoDgid(null); setErreur(null);
    const r = await fetch(`/api/comptabilite/liasse-ci?clientId=${clientId}&exercice=${exercice}`);
    if (!r.ok) { const x = await r.json().catch(() => ({})); setErreur(x.error ?? "Erreur."); return; }
    const alertes = decodeURIComponent(r.headers.get("X-Alertes") ?? "");
    const blob = await r.blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `SMT Cote d'Ivoire ${d?.identification.raisonSociale ?? ""} ${exercice}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    setInfoDgid(`Liasse SMT de Côte d'Ivoire (imprimé de la DGI reproduit) : page de garde, fiche d'identification, bilan, variation de l'avoir net, compte de résultat, immobilisations, emprunts et détail des charges. À compléter : centre des impôts, régime fiscal, codes, signataires, inventaire des stocks, effectifs.${alertes ? ` À vérifier : ${alertes}` : ""}`);
  };
  const ok = d?.concordance.every((c) => c.ok);
  return (
    <div className="space-y-4 p-6 text-sm">
      <div className="print:hidden space-y-1">
        <h1 className="text-2xl font-bold">Liasse SYSCOHADA du dossier</h1>
        <p className="text-slate-600">Bilan, compte de résultat, flux de trésorerie et notes annexes tirés de la balance du dossier, avec les contrôles de concordance à vérifier avant tout dépôt.</p>
      </div>
      <div className="flex flex-wrap items-end gap-2 print:hidden">
        <label>Dossier<br /><select className="rounded border border-slate-300 px-2 py-1" value={clientId} onChange={(e) => setClientId(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
        <label>Exercice<br /><input type="number" className="w-24 rounded border border-slate-300 px-2 py-1" value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        <button type="button" className="rounded bg-emerald-700 px-3 py-1.5 text-white disabled:opacity-50" disabled={!d} onClick={() => void exporter()}>Exporter la liasse (Excel)</button>
        <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50" disabled={!d || dgid} onClick={() => void modeleDgid()}>{dgid ? "Préparation…" : "Modèle officiel DGID (Sen-ETAFI)"}</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => void annexeDgid("clients")}>Annexe : liste des clients</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => void annexeDgid("sous-traitants")}>Annexe : sous-traitants</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => void annexeDgid("amortissements")}>Annexe : compte d&apos;amortissement</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => void annexeDgid("provisions")}>Annexe : provisions</button>
        <button type="button" className="rounded bg-slate-600 px-3 py-1.5 text-white disabled:opacity-50" disabled={!d || dgid} onClick={() => void modeleSmt()}>Modèle DGID système minimal (SMT)</button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50" disabled={!d} onClick={() => void smtCoteIvoire()}>Côte d&apos;Ivoire : SMT (DGI)</button>
      </div>
      {modeleCabinet !== undefined && !modeleRequis && (
        <p className="text-xs text-slate-500 print:hidden">Modèle officiel DGID utilisé : {modeleCabinet ? `version déposée par le cabinet le ${new Date(modeleCabinet.deposeLe).toLocaleDateString("fr-FR")} (${modeleCabinet.nom})` : modeleLivre ? "version livrée avec l'application (Sen-ETAFI)" : "aucun"} — <button type="button" className="underline" onClick={() => setModeleRequis(true)}>déposer une version plus récente</button> · modèles vierges : <a className="underline" href="/modeles-dgid/systeme-normal.xlsx">système normal</a>, <a className="underline" href="/modeles-dgid/smt.xlsx">SMT</a>, <a className="underline" href="/modeles-dgid/liste-clients.xlsx">liste des clients</a>, <a className="underline" href="/modeles-dgid/liste-sous-traitants.xlsx">sous-traitants</a></p>
      )}
      {clientId && <p className="text-xs text-slate-500 print:hidden">Export structuré pour une banque ou une Centrale des bilans (format de travail, non officiel, à convertir au format exigé) : <a className="underline" href={`/api/comptabilite/liasse-dossier/export?clientId=${clientId}&exercice=${exercice}`}>CSV</a> · <a className="underline" href={`/api/comptabilite/liasse-dossier/export?clientId=${clientId}&exercice=${exercice}&format=json`} target="_blank" rel="noreferrer">JSON</a></p>}
      {modeleRequis && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm space-y-2 print:hidden">
          <p>1. Téléchargez le modèle officiel « Système normal » depuis <a className="underline" href="https://sen-etafi.dgid.sn/assets/modele/modele_etats_financiers_DGID%20(Nouveau).xlsx" target="_blank" rel="noreferrer">la plateforme Sen-ETAFI de la DGID</a>. 2. Déposez-le ici (une seule fois pour le cabinet) :</p>
          <input type="file" accept=".xlsx" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append("fichier", f); const r = await fetch("/api/comptabilite/liasse-dgid", { method: "POST", body: fd }); const x = await r.json().catch(() => ({})); if (!r.ok) { setErreur(x.error ?? "Erreur."); return; } setModeleRequis(false); setErreur(null); setInfoDgid("Modèle officiel enregistré pour le cabinet."); void modeleDgid(); }} />
        </div>
      )}
      {infoDgid && <p className="rounded bg-emerald-50 px-3 py-2 text-emerald-900 print:hidden">{infoDgid} À compléter dans le classeur avant dépôt : fiches R2 et R3 (activités, dirigeants), rubriques de la fiche R1 non renseignées dans le dossier, notes non chiffrées automatiquement (1 à 5, 8 à 10, 12 à 16, 19, 27B, 28, 30 à 36) et commentaires des notes. Le classeur est ensuite transmis au membre de l'ONECCA qui le vise et le met à disposition sur Sen-ETAFI.</p>}
      {chargement && <p className="text-slate-500">Calcul en cours…</p>}
      {erreur && <p className="rounded bg-amber-50 px-3 py-2 text-amber-900">{erreur}</p>}
      {d && (
        <>
          <section className="rounded border border-slate-200 p-3">
            <h2 className="font-semibold">{d.identification.raisonSociale} — exercice du {d.identification.debut} au {d.identification.fin}</h2>
            <p className="text-xs text-slate-600">Identifiant fiscal : {d.identification.nif || "non renseigné"} · RCCM : {d.identification.rccm || "non renseigné"} · Source : {d.identification.source}{!d.comparatif && " · pas de données de l'exercice précédent (colonnes N-1 vides)"}</p>
          </section>
          <section className={`rounded border p-3 ${ok ? "border-emerald-200 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
            <h3 className="font-semibold">{ok ? "Concordance balance, états et liasse : conforme" : "Concordance : points à corriger avant dépôt"}</h3>
            <ul className="mt-1 space-y-0.5 text-xs">{d.concordance.map((c) => <li key={c.regle}><span className={c.ok ? "text-emerald-700" : "text-red-700"}>{c.ok ? "✓" : "✗"}</span> <strong>{c.regle}</strong> — {c.detail}</li>)}</ul>
            {d.anomalies.length > 0 && <ul className="mt-2 list-disc pl-5 text-xs text-amber-900">{d.anomalies.map((a) => <li key={a}>{a}</li>)}</ul>}
          </section>
          <ArreteEtats key={`${clientId}-${exercice}`} clientId={clientId} exercice={exercice} />
          <Tableau titre="Bilan — actif" lignes={d.etats.actif} brut ex={exercice} />
          <Tableau titre="Bilan — passif" lignes={d.etats.passif} ex={exercice} />
          <Tableau titre="Compte de résultat" lignes={d.etats.resultat} ex={exercice} />
          {d.tft && (
            <section className="rounded border border-slate-200 p-3 break-inside-avoid">
              <h3 className="mb-2 font-semibold">Tableau des flux de trésorerie {exercice}</h3>
              <table className="w-full text-xs"><tbody>
                <tr><td>Trésorerie nette d&apos;ouverture</td><td className="text-right">{f0(d.tft.tresorerieOuverture)}</td></tr>
                {([["Flux des activités opérationnelles", d.tft.exploitation, d.tft.fluxExploitation], ["Flux des activités d'investissement", d.tft.investissement, d.tft.fluxInvestissement], ["Flux des activités de financement", d.tft.financement, d.tft.fluxFinancement]] as [string, LigneTFT[], number][]).map(([t, l, tot]) => (
                  <Fragment key={t}>{l.map((x) => <tr key={t + x.code + x.label} className="border-t border-slate-100"><td className="pl-3">{x.code} {x.label}</td><td className="text-right">{f0(x.montant)}</td></tr>)}<tr className="bg-slate-50 font-semibold"><td>{t}</td><td className="text-right">{f0(tot)}</td></tr></Fragment>
                ))}
                <tr className="font-semibold"><td>Trésorerie nette de clôture</td><td className="text-right">{f0(d.tft.tresorerieClotureReelle)}</td></tr>
              </tbody></table>
            </section>
          )}
          <p className="text-[11px] text-slate-500 print:hidden">Le classeur Excel contient aussi les notes annexes, la concordance et la balance. Présentation SYSCOHADA révisé (système normal) : à rapprocher du modèle officiel de l&apos;administration fiscale du pays avant dépôt ; la télédéclaration n&apos;est pas faite par l&apos;application.</p>
        </>
      )}
    </div>
  );
}
