"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { calculerBusinessPlan, LIBELLES_MODE, scenarios, sensibilites, type Hypotheses, type ModeRevenu, type Annee, type LigneRevenu, type ChargeFixe, type Poste, type Investissement } from "@/lib/conseil/business-plan";
import { LIBELLES_STATUT, SECTIONS_BP, STATUTS_PROJET } from "@/lib/conseil/business-plan-schema";
import AssistantBusinessPlan from "@/components/conseil/AssistantBusinessPlan";

type Projet = { id: string; nom: string; secteur: string | null; pays: string; description: string | null; statut: (typeof STATUTS_PROJET)[number]; porteur: { nom?: string; email?: string; telephone?: string } | null; client: { id: string; nom: string } | null; hypotheses: Hypotheses; redaction: Record<string, string> | null };
type Onglet = "hypotheses" | "resultats" | "redaction" | "assistant";
const champ = "w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm";
const fmt = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));

/** Saisie d'une liste de nombres (« 20, 15, 10 ») : texte libre pendant la frappe, converti à la sortie du champ. */
function ListeNombres({ valeur, change, placeholder }: { valeur: number[]; change: (v: number[]) => void; placeholder?: string }) {
  const [texte, setTexte] = useState(valeur.join(", "));
  useEffect(() => { setTexte(valeur.join(", ")); }, [valeur]);
  return <input className={champ} value={texte} placeholder={placeholder} onChange={(e) => setTexte(e.target.value)} onBlur={() => change(texte.split(/[;,\s]+/).filter(Boolean).map(Number).filter((x) => Number.isFinite(x)))} />;
}
const Nombre = ({ v, change, min }: { v: number; change: (n: number) => void; min?: number }) => <input type="number" min={min} className={champ} value={Number.isFinite(v) ? v : 0} onChange={(e) => change(e.target.value === "" ? 0 : Number(e.target.value))} />;
/** Origine d'une ligne proposée par l'assistant, visible jusqu'à sa validation par le cabinet. */
const NoteIA = ({ note, valider }: { note?: string; valider: () => void }) => note ? (
  <div className="mt-1 flex items-start gap-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800"><span className="flex-1">{note}</span><button onClick={valider} className="shrink-0 font-bold underline">Valider</button></div>
) : null;
const Texte = ({ v, change, placeholder }: { v: string; change: (s: string) => void; placeholder?: string }) => <input className={champ} value={v} placeholder={placeholder} onChange={(e) => change(e.target.value)} />;
const Bloc = ({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) => (
  <section className="space-y-2 rounded-2xl border border-border bg-card p-4"><div><h3 className="font-bold">{titre}</h3>{aide && <p className="text-xs text-muted-foreground">{aide}</p>}</div>{children}</section>
);

/** Tableau éditable d'une liste d'objets. */
function Lignes<T>({ lignes, colonnes, nouvelle, change, ajout }: { lignes: T[]; colonnes: { titre: string; rendu: (l: T, maj: (p: Partial<T>) => void) => ReactNode; largeur?: string }[]; nouvelle: () => T; change: (l: T[]) => void; ajout: string }) {
  return (
    <div className="space-y-2">
      {lignes.length > 0 && (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr>{colonnes.map((c) => <th key={c.titre} className="p-1 font-semibold" style={{ minWidth: c.largeur }}>{c.titre}</th>)}<th /></tr></thead>
          <tbody>{lignes.map((l, i) => (
            <tr key={i}>{colonnes.map((c) => <td key={c.titre} className="p-1 align-top">{c.rendu(l, (p) => change(lignes.map((x, j) => (j === i ? { ...x, ...p } : x))))}</td>)}
              <td className="p-1"><button aria-label="Retirer" onClick={() => change(lignes.filter((_, j) => j !== i))} className="p-1.5 text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td></tr>))}</tbody>
        </table></div>
      )}
      <button onClick={() => change([...lignes, nouvelle()])} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />{ajout}</button>
    </div>
  );
}

function TableauAnnees({ annees, lignes }: { annees: Annee[]; lignes: [string, keyof Annee, boolean?][] }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
      <thead className="text-xs text-muted-foreground"><tr><th className="p-1.5 text-left" />{annees.map((a) => <th key={a.annee} className="p-1.5 text-right whitespace-nowrap">{a.libelle}</th>)}</tr></thead>
      <tbody>{lignes.map(([lib, cle, gras]) => (
        <tr key={String(cle)} className={`border-t border-border ${gras ? "font-bold" : ""}`}><td className="p-1.5 whitespace-nowrap">{lib}</td>{annees.map((a) => { const v = a[cle] as number | null; return <td key={a.annee} className={`p-1.5 text-right ${typeof v === "number" && v < 0 ? "text-rose-600" : ""}`}>{cle === "dscr" ? (v ?? "—") : fmt(v)}</td>; })}</tr>
      ))}</tbody>
    </table></div>
  );
}

export default function ProjetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [p, setP] = useState<Projet | null>(null);
  const [h, setH] = useState<Hypotheses | null>(null);
  const [red, setRed] = useState<Record<string, string>>({});
  const [onglet, setOnglet] = useState<Onglet>("hypotheses");
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [modifie, setModifie] = useState(false);
  const [redige, setRedige] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/conseil/projets/${id}`).then(async (r) => {
      const x = await r.json();
      if (!r.ok) throw new Error(x.error || "Chargement impossible");
      setP(x.projet); setH(x.projet.hypotheses); setRed(x.projet.redaction ?? {});
    }).catch((e) => setMessage({ ok: false, texte: e.message }));
  }, [id]);
  useEffect(() => {
    if (!modifie) return;
    const avant = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [modifie]);

  const res = useMemo(() => (h ? calculerBusinessPlan(h) : null), [h]);
  const sc = useMemo(() => (h && onglet === "resultats" ? scenarios(h) : null), [h, onglet]);
  const se = useMemo(() => (h && onglet === "resultats" ? sensibilites(h) : null), [h, onglet]);
  if (!p || !h || !res) return <main className="mx-auto max-w-6xl p-8 text-muted-foreground">{message?.texte ?? "Chargement du projet…"}</main>;

  const majH = (x: Partial<Hypotheses>) => { setH({ ...h, ...x }); setModifie(true); };
  const majG = (x: Partial<Hypotheses["general"]>) => majH({ general: { ...h.general, ...x } });
  const majF = (x: Partial<Hypotheses["financement"]>) => majH({ financement: { ...h.financement, ...x } });
  const majP = (x: Partial<Projet>) => { setP({ ...p, ...x }); setModifie(true); };
  const N = h.general.duree;

  const enregistrer = async () => {
    setMessage(null);
    const r = await fetch(`/api/conseil/projets/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nom: p.nom, secteur: p.secteur, pays: p.pays, description: p.description, statut: p.statut, hypotheses: h, redaction: red, ...(p.porteur && !p.client ? { porteur: { nom: p.porteur.nom ?? "", email: p.porteur.email ?? "", telephone: p.porteur.telephone ?? "" } } : {}) }) });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Enregistrement impossible." }); return; }
    setModifie(false); setMessage({ ok: true, texte: "Projet enregistré." });
  };
  const exporter = async () => {
    if (modifie) await enregistrer();
    const r = await fetch(`/api/conseil/projets/${id}/export`);
    if (!r.ok) { setMessage({ ok: false, texte: "Export impossible." }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(await r.blob()); a.download = `Business plan ${p.nom}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
  };
  const proposer = async (cle: string) => {
    setRedige(cle); setMessage(null);
    try {
      if (modifie) await enregistrer();
      const r = await fetch(`/api/conseil/projets/${id}/rediger`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: cle }) });
      const x = await r.json().catch(() => ({}));
      if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Proposition impossible." }); return; }
      const actuel = red[cle]?.trim();
      setRed({ ...red, [cle]: actuel ? `${actuel}\n\n--- Proposition ---\n${x.texte}` : x.texte }); setModifie(true);
      setMessage({ ok: true, texte: "Proposition ajoutée : relisez-la, complétez les passages [à compléter] puis enregistrez." });
    } finally { setRedige(null); }
  };

  const redigerVides = async () => {
    const vides = SECTIONS_BP.filter((s) => !red[s.cle]?.trim());
    if (!vides.length) { setMessage({ ok: true, texte: "Toutes les sections ont déjà un texte." }); return; }
    if (modifie) await enregistrer();
    const nouveau = { ...red };
    for (const s of vides) {
      setRedige(s.cle);
      const r = await fetch(`/api/conseil/projets/${id}/rediger`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: s.cle }) });
      const x = await r.json().catch(() => ({}));
      if (!r.ok) { setRedige(null); setRed(nouveau); setModifie(true); setMessage({ ok: false, texte: `${x.error ?? "Rédaction interrompue."} Sections déjà proposées conservées.` }); return; }
      nouveau[s.cle] = x.texte; setRed({ ...nouveau });
    }
    setRedige(null); setModifie(true);
    setMessage({ ok: true, texte: `${vides.length} section(s) proposée(s) : relisez-les, complétez les passages [à compléter] puis enregistrez.` });
  };

  const dossierCredit = async () => {
    const corps = { projetId: id, objet: p.description ?? p.nom, ...(p.client ? { clientId: p.client.id } : { porteur: { nom: p.porteur?.nom || p.nom, email: p.porteur?.email ?? "", telephone: p.porteur?.telephone ?? "", activite: p.secteur ?? "" }, pays: h.general.pays }) };
    const r = await fetch("/api/conseil/credits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMessage({ ok: false, texte: x.error ?? "Création du dossier de crédit impossible." }); return; }
    router.push(`/conseil/credits/${x.dossier.id}`);
  };

  const i = res.indicateurs;
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-6">
      <Link href="/conseil/projets" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Études & Business plans</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <input className="page-title w-full bg-transparent outline-none" value={p.nom} onChange={(e) => majP({ nom: e.target.value })} aria-label="Nom du projet" />
          <p className="text-sm text-muted-foreground">Pour : {p.client ? <Link className="underline" href={`/clients/${p.client.id}`}>{p.client.nom}</Link> : `${p.porteur?.nom ?? "porteur de projet"} (porteur hors clientèle)`} · Pays {h.general.pays}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="rounded-lg border border-border bg-card px-2 py-2 text-sm" value={p.statut} onChange={(e) => majP({ statut: e.target.value as Projet["statut"] })}>{STATUTS_PROJET.map((s) => <option key={s} value={s}>{LIBELLES_STATUT[s]}</option>)}</select>
          <button onClick={() => void enregistrer()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"><Save className="h-4 w-4" />{modifie ? "Enregistrer*" : "Enregistrer"}</button>
          <button onClick={() => void exporter()} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"><Download className="h-4 w-4" />Excel</button>
          <Link href={`/conseil/projets/${id}/document`} onClick={(e) => { if (modifie) { e.preventDefault(); void enregistrer().then(() => { window.location.href = `/conseil/projets/${id}/document`; }); } }} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"><FileText className="h-4 w-4" />Document</Link>
          <button onClick={() => void dossierCredit()} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold">Dossier de crédit</button>
        </div>
      </header>
      {message && <p className={`rounded-lg p-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{message.texte}</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[["CA dernière année", fmt(res.annees[N]?.ca)], ["Résultat cumulé", fmt(i.resultatCumule)], ["Trésorerie minimale", fmt(i.tresorerieMin)], ["VAN", fmt(i.van)], ["TRI du projet", i.triProjet == null ? "n.d." : `${i.triProjet} %`], ["Couverture dette min.", i.dscrMin ?? "—"]].map(([l, v]) => (
          <div key={l} className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-extrabold tabular-nums">{v}</p></div>
        ))}
      </div>
      {res.controles.filter((c) => c.niveau !== "info").length > 0 && <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{res.controles.filter((c) => c.niveau !== "info").map((c, k) => <li key={k}>• {c.texte}</li>)}</ul>}

      <div className="flex gap-1 border-b border-border">
        {([["hypotheses", "Hypothèses"], ["resultats", "Résultats"], ["redaction", "Rédaction"], ["assistant", "Assistant IA"]] as const).map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={`px-4 py-2 text-sm font-bold ${onglet === k ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>{l}</button>)}
      </div>

      {onglet === "hypotheses" && (
        <div className="space-y-4">
          <Bloc titre="Projet et paramètres généraux">
            <div className="grid gap-3 md:grid-cols-4">
              <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Description<Texte v={p.description ?? ""} change={(v) => majP({ description: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Secteur<Texte v={p.secteur ?? ""} change={(v) => majP({ secteur: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Pays (code)<Texte v={h.general.pays} change={(v) => { majG({ pays: v.toUpperCase() }); setP({ ...p, pays: v.toUpperCase() }); }} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Année de démarrage<Nombre v={h.general.anneeDebut} change={(v) => majG({ anneeDebut: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Durée (1 à 10 ans)<Nombre v={h.general.duree} min={1} change={(v) => majG({ duree: Math.max(1, Math.min(10, Math.round(v))) })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Impôt sur les bénéfices (%)<Nombre v={h.general.tauxIS} change={(v) => majG({ tauxIS: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Impôt minimum (% du CA)<Nombre v={h.general.impotMinimumPctCA} change={(v) => majG({ impotMinimumPctCA: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Taux d&apos;actualisation (%)<Nombre v={h.general.tauxActualisation} change={(v) => majG({ tauxActualisation: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Imprévus (% des investissements)<Nombre v={h.imprevusPct} change={(v) => majH({ imprevusPct: v })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Charges patronales (%)<Nombre v={h.general.tauxChargesPatronales} change={(v) => majG({ tauxChargesPatronales: v })} /></label>
              <label className="mt-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={h.general.chargesSelonPaie} onChange={(e) => majG({ chargesSelonPaie: e.target.checked })} />Charges selon le moteur de paie (Sénégal, Côte d&apos;Ivoire)</label>
            </div>
            <p className="text-xs text-muted-foreground">Les taux d&apos;impôt sont à saisir selon le pays et le régime : aucun taux n&apos;est appliqué par défaut. Charges patronales : {res.sourcesCharges.join(", ") || "aucun salarié saisi"}.</p>
          </Bloc>

          <Bloc titre="Chiffre d'affaires" aide="Une ligne par source de revenus. Croissance des volumes : une valeur par année à partir de l'année 2 (« 20, 15, 10 »), la dernière se prolonge.">
            <Lignes lignes={h.revenus} change={(l) => majH({ revenus: l })} ajout="Ajouter une source de revenus"
              nouvelle={(): LigneRevenu => ({ libelle: "", mode: "UNITES" as ModeRevenu, quantite: 0, frequence: 1, prix: 0, taux: 100, croissanceVolume: [10], croissancePrix: 0, coutVariablePct: 0 })}
              colonnes={[
                { titre: "Libellé", largeur: "160px", rendu: (l, m) => <><Texte v={l.libelle} change={(v) => m({ libelle: v })} /><NoteIA note={l.note} valider={() => m({ note: undefined })} /></> },
                { titre: "Mode", largeur: "130px", rendu: (l, m) => <select className={champ} value={l.mode} onChange={(e) => { const mode = e.target.value as ModeRevenu; m({ mode, frequence: mode === "ABONNEMENT" ? 12 : mode === "CLIENTS" ? l.frequence || 1 : 1, taux: mode === "COMMISSION" ? l.taux === 100 ? 10 : l.taux : 100 }); }}><option value="UNITES">Unités vendues</option><option value="CLIENTS">Clients × panier</option><option value="ABONNEMENT">Abonnements</option><option value="COMMISSION">Commissions</option><option value="FORFAIT">Contrats</option></select> },
                { titre: "Quantité", largeur: "110px", rendu: (l, m) => <div title={LIBELLES_MODE[l.mode].quantite}><Nombre v={l.quantite} change={(v) => m({ quantite: v })} /><span className="text-[10px] text-muted-foreground">{LIBELLES_MODE[l.mode].quantite}</span></div> },
                { titre: "Fréquence", largeur: "90px", rendu: (l, m) => l.mode === "CLIENTS" || l.mode === "ABONNEMENT" ? <Nombre v={l.frequence} change={(v) => m({ frequence: v })} /> : <span className="text-muted-foreground">—</span> },
                { titre: "Prix", largeur: "110px", rendu: (l, m) => <div><Nombre v={l.prix} change={(v) => m({ prix: v })} /><span className="text-[10px] text-muted-foreground">{LIBELLES_MODE[l.mode].prix}</span></div> },
                { titre: "Commission %", largeur: "80px", rendu: (l, m) => l.mode === "COMMISSION" ? <Nombre v={l.taux} change={(v) => m({ taux: v })} /> : <span className="text-muted-foreground">—</span> },
                { titre: "Croiss. volumes %", largeur: "110px", rendu: (l, m) => <ListeNombres valeur={l.croissanceVolume} change={(v) => m({ croissanceVolume: v })} placeholder="20, 15, 10" /> },
                { titre: "Croiss. prix %", largeur: "70px", rendu: (l, m) => <Nombre v={l.croissancePrix} change={(v) => m({ croissancePrix: v })} /> },
                { titre: "Coût variable % CA", largeur: "80px", rendu: (l, m) => <Nombre v={l.coutVariablePct} change={(v) => m({ coutVariablePct: v })} /> },
              ]} />
          </Bloc>

          <Bloc titre="Charges fixes" aide="Loyers, énergie, transport, assurances, honoraires, communication… et impôts et taxes (patente, foncier). Montant de l'année 1.">
            <Lignes lignes={h.chargesFixes} change={(l) => majH({ chargesFixes: l })} ajout="Ajouter une charge"
              nouvelle={(): ChargeFixe => ({ libelle: "", nature: "EXTERNES", montant: 0, croissance: 0 })}
              colonnes={[
                { titre: "Libellé", largeur: "200px", rendu: (l, m) => <><Texte v={l.libelle} change={(v) => m({ libelle: v })} /><NoteIA note={l.note} valider={() => m({ note: undefined })} /></> },
                { titre: "Nature", largeur: "150px", rendu: (l, m) => <select className={champ} value={l.nature} onChange={(e) => m({ nature: e.target.value as "EXTERNES" | "IMPOTS_TAXES" })}><option value="EXTERNES">Charges externes</option><option value="IMPOTS_TAXES">Impôts et taxes</option></select> },
                { titre: "Montant année 1", largeur: "130px", rendu: (l, m) => <Nombre v={l.montant} change={(v) => m({ montant: v })} /> },
                { titre: "Croissance %/an", largeur: "90px", rendu: (l, m) => <Nombre v={l.croissance} change={(v) => m({ croissance: v })} /> },
              ]} />
          </Bloc>

          <Bloc titre="Personnel" aide="Effectifs par année (« 1, 2, 2 ») ; la dernière valeur se prolonge.">
            <Lignes lignes={h.personnel} change={(l) => majH({ personnel: l })} ajout="Ajouter un poste"
              nouvelle={(): Poste => ({ intitule: "", effectifs: [1], salaireBrutMensuel: 0, moisPayes: 12, croissance: 0, cadre: false })}
              colonnes={[
                { titre: "Poste", largeur: "180px", rendu: (l, m) => <><Texte v={l.intitule} change={(v) => m({ intitule: v })} /><NoteIA note={l.note} valider={() => m({ note: undefined })} /></> },
                { titre: "Effectifs par année", largeur: "120px", rendu: (l, m) => <ListeNombres valeur={l.effectifs} change={(v) => m({ effectifs: v })} placeholder="1, 2, 2" /> },
                { titre: "Brut mensuel", largeur: "120px", rendu: (l, m) => <Nombre v={l.salaireBrutMensuel} change={(v) => m({ salaireBrutMensuel: v })} /> },
                { titre: "Mois payés", largeur: "70px", rendu: (l, m) => <Nombre v={l.moisPayes} change={(v) => m({ moisPayes: v })} /> },
                { titre: "Hausse %/an", largeur: "70px", rendu: (l, m) => <Nombre v={l.croissance} change={(v) => m({ croissance: v })} /> },
                { titre: "Cadre", rendu: (l, m) => <input type="checkbox" checked={l.cadre} onChange={(e) => m({ cadre: e.target.checked })} /> },
              ]} />
          </Bloc>

          <Bloc titre="Investissements" aide="Année 0 = démarrage. Durée d'amortissement 0 pour un bien non amortissable (terrain).">
            <Lignes lignes={h.investissements} change={(l) => majH({ investissements: l })} ajout="Ajouter un investissement"
              nouvelle={(): Investissement => ({ libelle: "", montant: 0, annee: 0, dureeAmortissement: 5 })}
              colonnes={[
                { titre: "Libellé", largeur: "220px", rendu: (l, m) => <><Texte v={l.libelle} change={(v) => m({ libelle: v })} /><NoteIA note={l.note} valider={() => m({ note: undefined })} /></> },
                { titre: "Montant", largeur: "130px", rendu: (l, m) => <Nombre v={l.montant} change={(v) => m({ montant: v })} /> },
                { titre: "Année", largeur: "70px", rendu: (l, m) => <Nombre v={l.annee} min={0} change={(v) => m({ annee: Math.max(0, Math.min(10, Math.round(v))) })} /> },
                { titre: "Amortissement (ans)", largeur: "90px", rendu: (l, m) => <Nombre v={l.dureeAmortissement} min={0} change={(v) => m({ dureeAmortissement: Math.max(0, Math.round(v)) })} /> },
              ]} />
          </Bloc>

          <Bloc titre="Besoin en fonds de roulement">
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-xs font-semibold text-muted-foreground">Délai de paiement des clients (jours)<Nombre v={h.bfr.delaiClientsJours} change={(v) => majH({ bfr: { ...h.bfr, delaiClientsJours: v } })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Délai de paiement des fournisseurs (jours)<Nombre v={h.bfr.delaiFournisseursJours} change={(v) => majH({ bfr: { ...h.bfr, delaiFournisseursJours: v } })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Stocks (jours d&apos;achats)<Nombre v={h.bfr.stockJoursAchats} change={(v) => majH({ bfr: { ...h.bfr, stockJoursAchats: v } })} /></label>
            </div>
          </Bloc>

          <Bloc titre="Financement">
            <p className="text-xs font-semibold text-muted-foreground">Apports en capital</p>
            <Lignes lignes={h.financement.apports} change={(l) => majF({ apports: l })} ajout="Ajouter un apport" nouvelle={() => ({ libelle: "Apport des associés", montant: 0, annee: 0 })}
              colonnes={[{ titre: "Libellé", largeur: "220px", rendu: (l, m) => <Texte v={l.libelle} change={(v) => m({ libelle: v })} /> }, { titre: "Montant", largeur: "130px", rendu: (l, m) => <Nombre v={l.montant} change={(v) => m({ montant: v })} /> }, { titre: "Année", largeur: "70px", rendu: (l, m) => <Nombre v={l.annee} min={0} change={(v) => m({ annee: Math.max(0, Math.min(10, Math.round(v))) })} /> }]} />
            <p className="pt-2 text-xs font-semibold text-muted-foreground">Emprunts (annuités constantes après le différé, pendant lequel seuls les intérêts sont payés)</p>
            <Lignes lignes={h.financement.emprunts} change={(l) => majF({ emprunts: l })} ajout="Ajouter un emprunt" nouvelle={() => ({ libelle: "Emprunt bancaire", montant: 0, annee: 0, tauxAnnuel: 9, dureeAnnees: 5, differeAnnees: 0 })}
              colonnes={[{ titre: "Libellé", largeur: "200px", rendu: (l, m) => <Texte v={l.libelle} change={(v) => m({ libelle: v })} /> }, { titre: "Montant", largeur: "130px", rendu: (l, m) => <Nombre v={l.montant} change={(v) => m({ montant: v })} /> }, { titre: "Année", largeur: "70px", rendu: (l, m) => <Nombre v={l.annee} min={0} change={(v) => m({ annee: Math.max(0, Math.min(10, Math.round(v))) })} /> }, { titre: "Taux %", largeur: "70px", rendu: (l, m) => <Nombre v={l.tauxAnnuel} change={(v) => m({ tauxAnnuel: v })} /> }, { titre: "Durée (ans)", largeur: "70px", rendu: (l, m) => <Nombre v={l.dureeAnnees} min={1} change={(v) => m({ dureeAnnees: Math.max(1, Math.round(v)) })} /> }, { titre: "Différé (ans)", largeur: "70px", rendu: (l, m) => <Nombre v={l.differeAnnees} min={0} change={(v) => m({ differeAnnees: Math.max(0, Math.round(v)) })} /> }]} />
            <p className="pt-2 text-xs font-semibold text-muted-foreground">Subventions d&apos;investissement (reprises au résultat sur la durée indiquée)</p>
            <Lignes lignes={h.financement.subventions} change={(l) => majF({ subventions: l })} ajout="Ajouter une subvention" nouvelle={() => ({ libelle: "Subvention", montant: 0, annee: 0, dureeReprise: 5 })}
              colonnes={[{ titre: "Libellé", largeur: "200px", rendu: (l, m) => <Texte v={l.libelle} change={(v) => m({ libelle: v })} /> }, { titre: "Montant", largeur: "130px", rendu: (l, m) => <Nombre v={l.montant} change={(v) => m({ montant: v })} /> }, { titre: "Année", largeur: "70px", rendu: (l, m) => <Nombre v={l.annee} min={0} change={(v) => m({ annee: Math.max(0, Math.min(10, Math.round(v))) })} /> }, { titre: "Reprise (ans)", largeur: "80px", rendu: (l, m) => <Nombre v={l.dureeReprise} min={1} change={(v) => m({ dureeReprise: Math.max(1, Math.round(v)) })} /> }]} />
          </Bloc>

          <Bloc titre="Scénarios" aide="Écarts appliqués aux volumes, aux prix et aux charges (fixes et salaires) par rapport au scénario réaliste.">
            <div className="grid gap-3 md:grid-cols-2">
              {(["pessimiste", "optimiste"] as const).map((k) => (
                <div key={k} className="grid grid-cols-3 gap-2"><p className="col-span-3 text-sm font-semibold capitalize">{k}</p>
                  {(["volume", "prix", "charges"] as const).map((c) => <label key={c} className="text-xs font-semibold text-muted-foreground">{c === "volume" ? "Volumes %" : c === "prix" ? "Prix %" : "Charges %"}<Nombre v={h.scenarios[k][c]} change={(v) => majH({ scenarios: { ...h.scenarios, [k]: { ...h.scenarios[k], [c]: v } } })} /></label>)}
                </div>
              ))}
            </div>
          </Bloc>
        </div>
      )}

      {onglet === "resultats" && (
        <div className="space-y-4">
          <Bloc titre="Plan de financement de démarrage">
            <div className="grid gap-4 md:grid-cols-2 text-sm">
              {([["Emplois", res.planInitial.emplois, res.planInitial.totalEmplois], ["Ressources", res.planInitial.ressources, res.planInitial.totalRessources]] as const).map(([t, l, tot]) => (
                <table key={t} className="w-full tabular-nums"><thead><tr><th className="p-1 text-left">{t}</th><th /></tr></thead><tbody>
                  {l.map((x, k) => <tr key={k} className="border-t border-border"><td className="p-1">{x.libelle}</td><td className="p-1 text-right">{fmt(x.montant)}</td></tr>)}
                  <tr className="border-t border-border font-bold"><td className="p-1">Total</td><td className="p-1 text-right">{fmt(tot)}</td></tr></tbody></table>
              ))}
            </div>
            <p className={`text-sm font-semibold ${res.planInitial.ecart < 0 ? "text-rose-600" : "text-emerald-700"}`}>{res.planInitial.ecart < 0 ? `Besoin non couvert : ${fmt(-res.planInitial.ecart)}` : `Ressources supérieures aux besoins de ${fmt(res.planInitial.ecart)}`}</p>
          </Bloc>
          <Bloc titre="Compte de résultat prévisionnel">
            <TableauAnnees annees={res.annees} lignes={[["Chiffre d'affaires", "ca", true], ["Coûts variables", "coutVariable"], ["Marge brute", "margeBrute", true], ["Charges externes", "externes"], ["Impôts et taxes", "impotsTaxes"], ["Salaires", "salaires"], ["Charges sociales", "chargesSociales"], ["Excédent brut d'exploitation", "ebe", true], ["Dotations aux amortissements", "dotations"], ["Résultat d'exploitation", "resultatExploitation"], ["Charges financières", "interets"], ["Reprise de subventions", "repriseSubventions"], ["Impôt sur le résultat", "impot"], ["Résultat net", "resultatNet", true], ["Capacité d'autofinancement", "caf"], ["Effectif", "effectif"], ["Seuil de rentabilité", "seuilRentabilite"], ["Point mort (jours)", "pointMortJours"]]} />
          </Bloc>
          <Bloc titre="Plan de financement et trésorerie">
            <TableauAnnees annees={res.annees} lignes={[["Capacité d'autofinancement", "caf"], ["Apports", "apports"], ["Emprunts", "emprunts"], ["Subventions", "subventions"], ["Investissements", "investissements"], ["Variation du BFR", "variationBfr"], ["Remboursements d'emprunts", "remboursements"], ["Flux de l'année", "flux", true], ["Trésorerie de fin d'année", "tresorerie", true], ["Couverture de la dette (DSCR)", "dscr"]]} />
          </Bloc>
          <Bloc titre="Bilan prévisionnel">
            <TableauAnnees annees={res.annees} lignes={[["Immobilisations nettes", "immobilisationsNettes"], ["Stocks", "stocks"], ["Clients", "clients"], ["Trésorerie", "tresorerieActif"], ["Total actif", "totalActif", true], ["Capital", "capital"], ["Report à nouveau", "reportANouveau"], ["Résultat", "resultatNet"], ["Subventions d'investissement", "subventionsNettes"], ["Emprunts", "dettesFinancieres"], ["Fournisseurs", "fournisseurs"], ["Découvert", "decouvert"], ["Total passif", "totalPassif", true]]} />
          </Bloc>
          <Bloc titre="Indicateurs" aide="VAN et TRI avec, en dernière année, la valeur nette comptable des immobilisations et la récupération du BFR comme valeur de sortie.">
            <div className="grid gap-2 text-sm md:grid-cols-3">
              {[["VAN du projet", fmt(i.van)], ["TRI du projet", i.triProjet == null ? "non calculable" : `${i.triProjet} %`], ["TRI des fonds propres", i.triFondsPropres == null ? "non calculable" : `${i.triFondsPropres} %`], ["Délai de récupération", i.delaiRecuperation == null ? "au-delà de l'horizon" : `${i.delaiRecuperation} ans`], ["Autonomie financière (fin)", i.autonomieFinanciere == null ? "—" : `${i.autonomieFinanciere} %`], ["Endettement / capitaux propres", i.endettement ?? "—"]].map(([l, v]) => <div key={l} className="flex justify-between border-b border-border py-1"><span>{l}</span><span className="font-semibold tabular-nums">{v}</span></div>)}
            </div>
          </Bloc>
          {sc && <Bloc titre="Scénarios">
            <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead className="text-xs text-muted-foreground"><tr><th className="p-1.5 text-left">Scénario</th><th className="p-1.5 text-right">CA dernière année</th><th className="p-1.5 text-right">Résultat cumulé</th><th className="p-1.5 text-right">Trésorerie min.</th><th className="p-1.5 text-right">VAN</th><th className="p-1.5 text-right">TRI</th><th className="p-1.5 text-right">DSCR min.</th></tr></thead>
              <tbody>{sc.map((s) => <tr key={s.nom} className="border-t border-border"><td className="p-1.5 font-semibold">{s.nom}</td><td className="p-1.5 text-right">{fmt(s.caDerniereAnnee)}</td><td className="p-1.5 text-right">{fmt(s.resultatCumule)}</td><td className={`p-1.5 text-right ${s.tresorerieMin < 0 ? "text-rose-600" : ""}`}>{fmt(s.tresorerieMin)}</td><td className="p-1.5 text-right">{fmt(s.van)}</td><td className="p-1.5 text-right">{s.triProjet == null ? "n.d." : `${s.triProjet} %`}</td><td className="p-1.5 text-right">{s.dscrMin ?? "—"}</td></tr>)}</tbody></table></div>
          </Bloc>}
          {se && <Bloc titre="Sensibilité de la VAN (chaque hypothèse à −10 % puis +10 %)">
            <div className="space-y-1.5">{(() => { const max = Math.max(1, ...se.map((s) => Math.max(Math.abs(s.vanBas), Math.abs(s.vanHaut)))); return se.map((s) => (
              <div key={s.cle} className="grid grid-cols-[150px_1fr_1fr] items-center gap-2 text-xs">
                <span>{s.libelle}</span>
                {[s.vanBas, s.vanHaut].map((v, k) => <div key={k} className="flex items-center gap-1"><div className={`h-3 rounded ${v < 0 ? "bg-rose-400" : "bg-emerald-500"}`} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /><span className="tabular-nums whitespace-nowrap">{k ? "+10 % : " : "−10 % : "}{fmt(v)}</span></div>)}
              </div>)); })()}</div>
          </Bloc>}
          {res.emprunts.map((e) => <Bloc key={e.libelle} titre={`Tableau d'emprunt — ${e.libelle}`}>
            <table className="w-full text-sm tabular-nums"><thead className="text-xs text-muted-foreground"><tr><th className="p-1 text-left">Année</th><th className="p-1 text-right">Intérêts</th><th className="p-1 text-right">Capital remboursé</th><th className="p-1 text-right">Capital restant dû</th></tr></thead>
              <tbody>{e.lignes.map((l) => <tr key={l.annee} className="border-t border-border"><td className="p-1">{res.annees[l.annee]?.libelle}</td><td className="p-1 text-right">{fmt(l.interets)}</td><td className="p-1 text-right">{fmt(l.remboursement)}</td><td className="p-1 text-right">{fmt(l.crdFin)}</td></tr>)}</tbody></table>
          </Bloc>)}
          {res.controles.length > 0 && <Bloc titre="Contrôles"><ul className="space-y-1 text-sm">{res.controles.map((c, k) => <li key={k} className={c.niveau === "erreur" ? "text-rose-700" : c.niveau === "alerte" ? "text-amber-800" : "text-muted-foreground"}>• {c.texte}</li>)}</ul></Bloc>}
          <p className="text-xs text-muted-foreground">Prévisions établies à partir d&apos;hypothèses saisies par le cabinet : elles ne constituent ni une garantie de résultat ni un avis de financement.</p>
        </div>
      )}

      {onglet === "assistant" && <AssistantBusinessPlan id={id} secteur={p.secteur} pays={h.general.pays} h={h} appliquer={majH} avantAppel={async () => { if (modifie) await enregistrer(); }} />}

      {onglet === "redaction" && (
        <div className="space-y-4">
          <button disabled={redige !== null} onClick={() => void redigerVides()} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50"><Sparkles className="h-4 w-4" />{redige ? `Rédaction : ${SECTIONS_BP.find((x) => x.cle === redige)?.titre ?? ""}…` : "Rédiger toutes les sections vides"}</button>
          <p className="text-sm text-muted-foreground">Rédigez chaque partie, ou demandez une proposition : l&apos;agent n&apos;utilise que les informations du projet et les chiffres calculés, sans recherche sur internet, et signale ce qui manque par « [à compléter] ». Vous relisez et validez.</p>
          {SECTIONS_BP.map((s) => (
            <Bloc key={s.cle} titre={s.titre} aide={s.aide}>
              <textarea className={`${champ} min-h-[140px]`} value={red[s.cle] ?? ""} onChange={(e) => { setRed({ ...red, [s.cle]: e.target.value }); setModifie(true); }} />
              <button disabled={redige !== null} onClick={() => void proposer(s.cle)} className="inline-flex items-center gap-1 text-sm font-semibold text-primary disabled:opacity-50"><Sparkles className="h-4 w-4" />{redige === s.cle ? "Rédaction…" : "Proposer un texte"}</button>
            </Bloc>
          ))}
        </div>
      )}
    </main>
  );
}
