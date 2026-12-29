"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PanneauBic } from "@/components/financement/PanneauBic";
import { ArrowLeft, ExternalLink, FileText, Plus, Save, ShieldCheck, Sparkles, Trash2, Upload } from "lucide-react";
import { agregerParMois, natureParLibelle, type Garantie } from "@/lib/conseil/dossier-credit";
import type { CalculDossier } from "@/lib/conseil/dossier-credit-serveur";
import { lireFichierReleve } from "@/lib/banque/lire-fichier-releve";

type Dossier = {
  id: string; nom: string; pays: string; typeEntreprise: "INDIVIDUELLE" | "SOCIETE" | "PORTEUR"; banque: string | null; objet: string; description: string | null;
  montant: number; dureeMois: number; tauxAnnuel: number; differeMois: number; apport: number; coutProjet: number; couvertureCible: number;
  source: "COMPTA" | "RELEVES" | "FICHIER"; finPeriode: string | null; clientId: string | null;
  activiteImportee: { fichier: string; lignes: number; mois: { mois: string; encaissements: number; decaissements: number; echeances: number; exclus: number }[] } | null;
  garanties: Garantie[] | null; pieces: Record<string, "MANQUANT" | "RECU" | "SANS_OBJET"> | null; redaction: Record<string, string> | null; statut: string;
};
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const fmt = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
const nomMois = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });
const Bloc = ({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) => (
  <section className="space-y-3 rounded-2xl border border-border bg-card p-5"><div><h2 className="font-bold">{titre}</h2>{aide && <p className="text-xs text-muted-foreground">{aide}</p>}</div>{children}</section>
);
const VERDICT = { COHERENTE: ["Demande cohérente avec la capacité", "bg-emerald-50 text-emerald-800"], LIMITE: ["Demande au-dessus du montant prudent", "bg-amber-50 text-amber-800"], EXCESSIVE: ["Demande excessive au regard de la trésorerie", "bg-rose-50 text-rose-800"] } as const;

export default function DossierCreditPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Dossier | null>(null);
  const [c, setC] = useState<CalculDossier | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [modifie, setModifie] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const r = await fetch(`/api/conseil/credits/${id}`);
    const x = await r.json();
    if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Chargement impossible." }); return; }
    setD(x.dossier); setC(x.calcul); setModifie(false);
  }, [id]);
  useEffect(() => { void charger(); }, [charger]);

  if (!d || !c) return <main className="mx-auto max-w-6xl p-8 text-muted-foreground">{message?.texte ?? "Chargement du dossier…"}</main>;
  const maj = (x: Partial<Dossier>) => { setD({ ...d, ...x }); setModifie(true); };
  const enregistrer = async (extra: Partial<Dossier> = {}) => {
    setMessage(null);
    const v = { ...d, ...extra };
    const r = await fetch(`/api/conseil/credits/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      nom: v.nom, pays: v.pays, typeEntreprise: v.typeEntreprise, banque: v.banque, objet: v.objet, description: v.description, montant: v.montant, dureeMois: v.dureeMois, tauxAnnuel: v.tauxAnnuel,
      differeMois: v.differeMois, apport: v.apport, coutProjet: v.coutProjet, couvertureCible: v.couvertureCible, source: v.source, finPeriode: v.finPeriode ? v.finPeriode.slice(0, 10) : null,
      activiteImportee: v.activiteImportee, garanties: v.garanties ?? [], pieces: v.pieces ?? {}, redaction: v.redaction ?? {}, statut: v.statut,
    }) });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Enregistrement impossible." }); return false; }
    await charger(); setMessage({ ok: true, texte: "Dossier enregistré et recalculé." });
    return true;
  };
  const deposer = async (fichiers: FileList) => {
    setEnCours("fichier"); setMessage(null);
    try {
      const mouvements = [];
      let lignes = 0;
      for (const f of Array.from(fichiers)) {
        const r = await lireFichierReleve(f);
        lignes += r.lignes.length;
        mouvements.push(...r.lignes.map((l) => ({ date: l.date, montant: l.montant, sens: l.sens, libelle: l.libelle, nature: natureParLibelle(l.sens, l.libelle), source: "FICHIER" as const })));
      }
      if (!mouvements.length) { setMessage({ ok: false, texte: "Aucun mouvement lisible dans ce fichier." }); return; }
      const a = agregerParMois(mouvements);
      const activiteImportee = { fichier: Array.from(fichiers).map((f) => f.name).join(", ").slice(0, 200), lignes, mois: a.mois.slice(-36) };
      await enregistrer({ source: "FICHIER", activiteImportee, finPeriode: a.fin });
      setMessage({ ok: true, texte: `${lignes} mouvement(s) lus dans le navigateur ; seuls les totaux mensuels ont été enregistrés. Virements internes, déblocages de prêt et apports sont exclus ; les remboursements de prêts sont comptés à part.` });
    } catch (e) { setMessage({ ok: false, texte: e instanceof Error ? e.message : "Fichier illisible." }); }
    finally { setEnCours(null); }
  };
  const rediger = async (doc: "lettre" | "synthese") => {
    if (modifie && !(await enregistrer())) return;
    setEnCours(doc); setMessage(null);
    try {
      const r = await fetch(`/api/conseil/credits/${id}/rediger`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ document: doc }) });
      const x = await r.json().catch(() => ({}));
      if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Proposition impossible." }); return; }
      maj({ redaction: { ...(d.redaction ?? {}), [doc]: x.texte } });
      setMessage({ ok: true, texte: "Proposition ajoutée : relisez-la, complétez les passages [à compléter], puis enregistrez." });
    } finally { setEnCours(null); }
  };

  const s = c.stats, k = c.capacite;
  const maxMois = Math.max(1, ...c.mois.map((m) => Math.max(m.encaissements, m.decaissements)));
  const garanties = d.garanties ?? [];
  const pieces = d.pieces ?? {};
  const [libVerdict, couleurVerdict] = VERDICT[k.verdict];
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-6">
      <Link href="/conseil/credits" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Dossiers de crédit</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">{d.nom}</h1><p className="text-sm text-muted-foreground">{d.objet || "Objet à préciser"}{d.banque ? ` · ${d.banque}` : ""} · {d.pays}</p></div>
        <div className="flex flex-wrap gap-2">
          <select className="rounded-lg border border-border bg-card px-2 py-2 text-sm" value={d.statut} onChange={(e) => maj({ statut: e.target.value })}>{[["BROUILLON", "En préparation"], ["PRET", "Prêt à déposer"], ["DEPOSE", "Déposé"], ["ACCORDE", "Accordé"], ["REFUSE", "Refusé"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button onClick={() => void enregistrer()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"><Save className="h-4 w-4" />{modifie ? "Enregistrer et recalculer*" : "Enregistrer"}</button>
          <Link href={`/conseil/credits/${id}/document`} onClick={(e) => { if (modifie) { e.preventDefault(); void enregistrer().then((ok) => { if (ok) window.location.href = `/conseil/credits/${id}/document`; }); } }} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"><FileText className="h-4 w-4" />Dossier à imprimer</Link>
        </div>
      </header>
      {message && <p className={`rounded-lg p-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{message.texte}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Encaissements moyens / mois", fmt(s.encaissementsMoyens)], ["Excédent retenu / mois", fmt(s.excedentRetenu)], ["Montant prudent", fmt(k.montantMax)], ["Couverture de la demande", k.couverture ?? "—"]].map(([l, v]) => (
          <div key={String(l)} className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-extrabold tabular-nums">{v}</p></div>))}
      </div>
      {d.montant > 0 && <p className={`rounded-lg p-3 text-sm font-semibold ${couleurVerdict}`}>{libVerdict} — échéance estimée {fmt(k.echeance)} par mois pour une échéance supportable de {fmt(k.echeanceSupportable)}.</p>}
      {c.points.length > 0 && <ul className="space-y-1 rounded-lg border border-border bg-card p-3 text-sm">{c.points.map((p, i) => <li key={i} className={p.niveau === "bloquant" ? "text-rose-700" : p.niveau === "attention" ? "text-amber-800" : "text-muted-foreground"}>• {p.texte}</li>)}</ul>}

      <Bloc titre="1. Le besoin">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Objet du crédit<input className={`${champ} mt-1`} value={d.objet} onChange={(e) => maj({ objet: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Banque<input className={`${champ} mt-1`} value={d.banque ?? ""} onChange={(e) => maj({ banque: e.target.value })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Forme<select className={`${champ} mt-1`} value={d.typeEntreprise} onChange={(e) => maj({ typeEntreprise: e.target.value as Dossier["typeEntreprise"] })}><option value="INDIVIDUELLE">Entreprise individuelle</option><option value="SOCIETE">Société</option><option value="PORTEUR">Porteur de projet</option></select></label>
          {([["Coût total du projet", "coutProjet"], ["Apport personnel", "apport"], ["Montant demandé", "montant"], ["Taux annuel (%)", "tauxAnnuel"], ["Durée (mois)", "dureeMois"], ["Différé (mois)", "differeMois"], ["Couverture visée", "couvertureCible"]] as const).map(([l, cle]) => (
            <label key={cle} className="text-xs font-semibold text-muted-foreground">{l}<input type="number" min={0} step={cle === "couvertureCible" ? 0.1 : cle === "tauxAnnuel" ? 0.1 : 1} className={`${champ} mt-1`} value={d[cle]} onChange={(e) => maj({ [cle]: Number(e.target.value) || 0 } as Partial<Dossier>)} /></label>))}
          <label className="text-xs font-semibold text-muted-foreground md:col-span-4">Précisions (utilisation des fonds, contexte)<textarea className={`${champ} mt-1 min-h-[60px]`} value={d.description ?? ""} onChange={(e) => maj({ description: e.target.value })} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Le taux est celui que propose la banque : aucun taux n&apos;est appliqué par défaut. Couverture visée : excédent mensuel divisé par l&apos;ensemble des échéances (1,3 par défaut, à ajuster selon la banque).</p>
      </Bloc>

      <Bloc titre="2. La preuve de l'activité" aide="Douze derniers mois complets. Les virements internes, les déblocages de prêts et les apports sont exclus ; les remboursements de prêts existants sont comptés à part et réduisent la capacité.">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">Source<select className={`${champ} mt-1`} value={d.source} onChange={(e) => void enregistrer({ source: e.target.value as Dossier["source"] })}>
            {d.clientId && <option value="COMPTA">Comptabilité du cabinet (écritures validées)</option>}
            {d.clientId && <option value="RELEVES">Relevés bancaires et mobile money importés</option>}
            <option value="FICHIER">Relevés déposés pour ce dossier</option>
          </select></label>
          <label className="text-xs font-semibold text-muted-foreground">Fin de la période<input type="date" className={`${champ} mt-1`} value={d.finPeriode?.slice(0, 10) ?? c.fin} onChange={(e) => void enregistrer({ finPeriode: e.target.value || null })} /></label>
          {d.source === "FICHIER" && <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold"><Upload className="h-4 w-4" />{enCours === "fichier" ? "Lecture…" : "Déposer des relevés (banque, Wave, Orange Money…)"}<input type="file" multiple accept=".sta,.mt940,.940,.txt,.xml,.xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.length && void deposer(e.target.files)} /></label>}
        </div>
        {d.source === "FICHIER" && d.activiteImportee && <p className="text-xs text-muted-foreground">Fichiers : {d.activiteImportee.fichier} — {d.activiteImportee.lignes} mouvements (seuls les totaux mensuels sont conservés).</p>}
        <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground"><tr><th className="p-1 text-left">Mois</th><th className="p-1 text-right">Encaissements</th><th className="p-1 text-right">Décaissements</th><th className="p-1 text-right">Excédent</th><th className="p-1 text-right">Échéances existantes</th><th className="p-1 text-left w-1/3" /></tr></thead>
          <tbody>{c.mois.map((m) => (
            <tr key={m.mois} className="border-t border-border"><td className="p-1">{nomMois(m.mois)}</td><td className="p-1 text-right">{fmt(m.encaissements)}</td><td className="p-1 text-right">{fmt(m.decaissements)}</td><td className={`p-1 text-right ${m.excedent < 0 ? "text-rose-600" : ""}`}>{fmt(m.excedent)}</td><td className="p-1 text-right">{m.echeances ? fmt(m.echeances) : "—"}</td>
              <td className="p-1"><div className="h-2 rounded bg-emerald-500" style={{ width: `${(m.encaissements / maxMois) * 100}%` }} /><div className="mt-0.5 h-2 rounded bg-rose-300" style={{ width: `${(m.decaissements / maxMois) * 100}%` }} /></td></tr>))}</tbody>
        </table></div>
        <div className="grid gap-2 text-sm md:grid-cols-3">
          {[["Mois retracés", s.moisCouverts], ["Encaissements sur la période", fmt(s.encaissementsAnnuels)], ["Médiane des encaissements", fmt(s.encaissementsMedians)], ["Variation d'un mois à l'autre", s.regularite == null ? "—" : `${s.regularite} %`], ["Tendance (fin / début)", s.tendancePct == null ? "—" : `${s.tendancePct} %`], ["Mois déficitaires", s.moisDeficitaires]].map(([l, v]) => <div key={String(l)} className="flex justify-between border-b border-border py-1"><span>{l}</span><span className="font-semibold">{v}</span></div>)}
        </div>
        <p className="text-xs text-muted-foreground">Excédent retenu : le plus bas entre la moyenne et la médiane des excédents mensuels, pour rester prudent.</p>
      </Bloc>

      <Bloc titre="3. Le montant raisonnable">
        <p className="text-sm">Avec un excédent de <b>{fmt(s.excedentRetenu)}</b> par mois{s.echeancesExistantes ? <> et <b>{fmt(s.echeancesExistantes)}</b> d&apos;échéances déjà en cours</> : null}, l&apos;entreprise peut supporter une nouvelle échéance d&apos;environ <b>{fmt(k.echeanceSupportable)}</b> par mois (couverture {k.couvertureCible}).</p>
        <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground"><tr><th className="p-1 text-left">Durée</th><th className="p-1 text-right">Montant maximal</th><th className="p-1 text-right">Échéance pour le montant demandé</th></tr></thead>
          <tbody>{k.variantes.map((v) => <tr key={v.dureeMois} className={`border-t border-border ${v.dureeMois === d.dureeMois ? "font-bold" : ""}`}><td className="p-1">{v.dureeMois} mois</td><td className="p-1 text-right">{fmt(v.montantMax)}</td><td className={`p-1 text-right ${d.montant && v.echeancePourDemande > k.echeanceSupportable ? "text-rose-600" : ""}`}>{d.montant ? fmt(v.echeancePourDemande) : "—"}</td></tr>)}</tbody>
        </table></div>
        {k.partEncaissements != null && <p className="text-xs text-muted-foreground">Les échéances représenteraient {k.partEncaissements} % des encaissements mensuels moyens.</p>}
      </Bloc>

      <Bloc titre="4. Les garanties" aide="Ce que l'entreprise peut apporter, et les dispositifs de garantie qui peuvent compléter.">
        {garanties.map((g, i) => (
          <div key={i} className="grid items-center gap-2 md:grid-cols-[180px_1fr_150px_auto]">
            <select className={champ} value={g.nature} onChange={(e) => maj({ garanties: garanties.map((x, j) => (j === i ? { ...x, nature: e.target.value } : x)) })}>{["Nantissement du matériel financé", "Caution personnelle", "Gage de véhicule", "Hypothèque", "Dépôt à terme / épargne nantie", "Domiciliation des recettes", "Fonds de garantie", "Autre"].map((n) => <option key={n}>{n}</option>)}</select>
            <input className={champ} placeholder="Description" value={g.description} onChange={(e) => maj({ garanties: garanties.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
            <input type="number" min={0} className={champ} placeholder="Valeur" value={g.valeur || ""} onChange={(e) => maj({ garanties: garanties.map((x, j) => (j === i ? { ...x, valeur: Number(e.target.value) || 0 } : x)) })} />
            <button aria-label="Retirer" onClick={() => maj({ garanties: garanties.filter((_, j) => j !== i) })} className="p-2 text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
          </div>))}
        <button onClick={() => maj({ garanties: [...garanties, { nature: "Nantissement du matériel financé", description: "", valeur: 0 }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Ajouter une garantie</button>
        <div className="rounded-xl bg-muted/40 p-3">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4" />Dispositifs de garantie à étudier ({d.pays})</p>
          {c.fonds.filter((f) => f.pays !== "REGION").length === 0 && <p className="mb-2 text-xs text-muted-foreground">Aucun fonds national identifié pour ce pays dans nos relevés : voir les dispositifs régionaux.</p>}
          <ul className="space-y-2 text-sm">{c.fonds.map((f) => (
            <li key={f.sigle}><span className="font-semibold">{f.sigle}</span>{f.pays === "REGION" ? " (régional)" : ""} — {f.nom}. <span className="text-muted-foreground">{f.resume}</span>{f.statut && <span className="text-amber-700"> {f.statut}</span>} <a href={f.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs text-primary underline">source<ExternalLink className="h-3 w-3" /></a></li>))}</ul>
          <p className="mt-2 text-xs text-muted-foreground">Repères relevés le {new Date(c.fondsReleveLe).toLocaleDateString("fr-FR")} dans des sources publiques : conditions, quotités et frais à vérifier auprès du fonds ou de la banque. La plupart passent par la banque, qui doit disposer d&apos;une convention avec le fonds.</p>
          <Link href="/financement/guichets" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary underline">Voir tous les guichets adaptés (lignes dédiées, fonds propres, garanties pour les dirigeantes)…</Link>
        </div>
      </Bloc>

      <Bloc titre="5. Les pièces" aide="Liste habituelle, à adapter à la banque. Le client peut déposer ses pièces depuis le portail client.">
        <div className="grid gap-1 md:grid-cols-2">{c.pieces.map((p) => (
          <div key={p.cle} className="flex items-center justify-between gap-2 border-b border-border py-1 text-sm"><span>{p.libelle}</span>
            <select className="rounded border border-border bg-background px-1 py-0.5 text-xs" value={pieces[p.cle] ?? "MANQUANT"} onChange={(e) => maj({ pieces: { ...pieces, [p.cle]: e.target.value as "MANQUANT" | "RECU" | "SANS_OBJET" } })}><option value="MANQUANT">Manquante</option><option value="RECU">Reçue</option><option value="SANS_OBJET">Sans objet</option></select></div>))}</div>
        <p className="text-xs text-muted-foreground">{c.pieces.filter((p) => pieces[p.cle] === "RECU" || pieces[p.cle] === "SANS_OBJET").length} / {c.pieces.length} pièces réunies.</p>
      </Bloc>

      <Bloc titre="5 bis. Rapport de solvabilité (BIC)" aide="La banque consultera le bureau d'information sur le crédit : mieux vaut connaître le rapport avant elle, expliquer les incidents et rapprocher l'encours déclaré de la comptabilité.">
        <PanneauBic dossierId={id} />
      </Bloc>

      <Bloc titre="6. Les documents" aide="L'assistant n'utilise que les chiffres du dossier, sans embellir, et marque ce qui manque par [à compléter]. Vous relisez avant tout envoi.">
        {(["lettre", "synthese"] as const).map((doc) => (
          <div key={doc} className="space-y-1">
            <div className="flex items-center justify-between"><p className="text-sm font-semibold">{doc === "lettre" ? "Lettre de demande de crédit" : "Fiche de synthèse pour le chargé de clientèle"}</p>
              <button disabled={enCours !== null} onClick={() => void rediger(doc)} className="inline-flex items-center gap-1 text-sm font-semibold text-primary disabled:opacity-50"><Sparkles className="h-4 w-4" />{enCours === doc ? "Rédaction…" : "Proposer un texte"}</button></div>
            <textarea className={`${champ} min-h-[160px]`} value={d.redaction?.[doc] ?? ""} onChange={(e) => maj({ redaction: { ...(d.redaction ?? {}), [doc]: e.target.value } })} />
          </div>))}
      </Bloc>
      <p className="text-xs text-muted-foreground">Le dossier présente la situation telle qu&apos;elle ressort des comptes et des relevés ; il ne garantit pas l&apos;accord de la banque.</p>
    </main>
  );
}
