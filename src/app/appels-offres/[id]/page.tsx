"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, AlertTriangle, XCircle, Loader2, Sparkles, Save, Download, Plus, Trash2, Gauge } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { STATUTS, TYPES_MISSION, TYPES_PIECE, calculOffreFinanciere, type StatutAO, type LigneFinanciere } from "@/lib/appels-offres/regles";
import { confirmer } from "@/components/ui/Confirmation";

type Facteur = { critere: string; points: number; max: number; detail: string; bloquant?: boolean };
type LigneConf = { libelle: string; type: string; fournie?: boolean; etat: string; piece: { libelle: string; expireLe: string | null } | null };
type Donnees = {
  appelOffre: {
    id: string; titre: string; acheteur: string; bailleur: string | null; typeMission: string; reference: string | null; source: string | null;
    dateLimite: string | null; montantEstime: number | null; dureeJours: number | null; statut: StatutAO; termesReference: string | null;
    criteres: { referencesExigees?: number | null; anneesReference?: number | null; expertsCles?: { profil: string; anneesMin?: number | null }[]; remarques?: string } | null;
    piecesExigees: { libelle: string; type: string; fournie?: boolean }[] | null;
    offreTechnique: { sections: { titre: string; contenu: string }[]; aCompleter?: string[]; redigeeLe?: string } | null;
    offreFinanciere: { lignes: LigneFinanciere[]; fraisRemboursables: number; tauxTva: number; remisePourcent: number } | null;
    prixPropose: number | null; prixGagnant: number | null; attributaire: string | null; motifResultat: string | null;
  };
  conformite: { lignes: LigneConf[]; complet: boolean; aRegler: number };
  decision: { score: number; verdict: "GO" | "A_ETUDIER" | "NO_GO"; facteurs: Facteur[] };
  cvs: { id: string; nom: string; titre: string; tauxJournalier: number | null }[];
};

const fcfa = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} FCFA`);
const ETAT: Record<string, { libelle: string; icone: typeof CheckCircle2; couleur: string }> = {
  VALIDE: { libelle: "Valide", icone: CheckCircle2, couleur: "text-[#047857]" },
  FOURNIE: { libelle: "Prête", icone: CheckCircle2, couleur: "text-[#047857]" },
  A_FOURNIR: { libelle: "À préparer", icone: AlertTriangle, couleur: "text-[#B45309]" },
  EXPIRE_AVANT_DATE_LIMITE: { libelle: "Expire avant la date limite", icone: AlertTriangle, couleur: "text-[#B45309]" },
  EXPIREE: { libelle: "Expirée", icone: XCircle, couleur: "text-[#B91C1C]" },
  MANQUANTE: { libelle: "Absente de la bibliothèque", icone: XCircle, couleur: "text-[#B91C1C]" },
};
type Onglet = "decision" | "avis" | "pieces" | "technique" | "financiere" | "resultat";

export default function AppelOffrePage() {
  const id = String(useParams()?.id ?? "");
  const router = useRouter();
  const [d, setD] = useState<Donnees | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("decision");

  const charger = useCallback(() => {
    fetch(`/api/appels-offres/${id}`).then(async (r) => { const j = await r.json(); if (!r.ok) { toast.error(j.error); router.push("/appels-offres"); } else setD(j); });
  }, [id, router]);
  useEffect(() => { if (id) charger(); }, [id, charger]);

  const maj = async (data: Record<string, unknown>, message = "Enregistré") => {
    const r = await fetch(`/api/appels-offres/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const j = await r.json();
    if (!r.ok) { toast.error(j.error || "Enregistrement impossible"); return false; }
    toast.success(message); charger(); return true;
  };

  if (!d) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>;
  const ao = d.appelOffre;
  const onglets: [Onglet, string][] = [["decision", "Décision"], ["avis", "Avis et termes de référence"], ["pieces", `Pièces (${d.conformite.aRegler} à régler)`], ["technique", "Offre technique"], ["financiere", "Offre financière"], ["resultat", "Soumission et résultat"]];

  return (
    <div className="space-y-5">
      <Link href="/appels-offres" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Appels d&apos;offres</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="page-title">{ao.titre}</h2>
          <p className="page-subtitle">{ao.acheteur}{ao.bailleur ? ` · ${ao.bailleur}` : ""} · {TYPES_MISSION[ao.typeMission as keyof typeof TYPES_MISSION] ?? ao.typeMission}{ao.dateLimite ? ` · dépôt avant le ${new Date(ao.dateLimite).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}` : ""}</p>
        </div>
        <select value={ao.statut} onChange={(e) => maj({ statut: e.target.value }, "Statut mis à jour")} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold">
          {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="tabs-scroll flex gap-1 border-b border-border">
        {onglets.map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={cn("whitespace-nowrap px-3 py-2 text-sm font-semibold border-b-2", onglet === k ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{l}</button>)}
      </div>

      {onglet === "decision" && <Decision d={d} maj={maj} />}
      {onglet === "avis" && <Avis d={d} maj={maj} />}
      {onglet === "pieces" && <Pieces d={d} maj={maj} />}
      {onglet === "technique" && <Technique d={d} recharger={charger} maj={maj} />}
      {onglet === "financiere" && <Financiere d={d} maj={maj} />}
      {onglet === "resultat" && <Resultat d={d} maj={maj} />}
    </div>
  );
}

type Maj = (data: Record<string, unknown>, message?: string) => Promise<boolean>;

function Decision({ d, maj }: { d: Donnees; maj: Maj }) {
  const { score, verdict, facteurs } = d.decision;
  const couleur = verdict === "GO" ? "#047857" : verdict === "A_ETUDIER" ? "#B45309" : "#B91C1C";
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="apix-card p-6 text-center">
        <Gauge className="mx-auto h-6 w-6" style={{ color: couleur }} />
        <div className="mt-2 text-5xl font-bold tabular-nums" style={{ color: couleur }}>{score}</div>
        <div className="text-sm font-bold" style={{ color: couleur }}>{verdict === "GO" ? "On y va" : verdict === "A_ETUDIER" ? "À étudier" : "Pas recommandé"}</div>
        <p className="mt-2 text-xs text-muted-foreground">Calculé à partir de vos références, CV, pièces administratives et du délai restant. La décision reste celle de l&apos;associé.</p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={() => maj({ statut: "GO" }, "Décision : on y va")} className="rounded-lg bg-[#047857] px-3 py-2 text-sm font-bold text-[#FFFFFF]">On y va</button>
          <button onClick={() => maj({ statut: "NO_GO" }, "Décision : on n'y va pas")} className="rounded-lg border border-border px-3 py-2 text-sm font-bold">On n&apos;y va pas</button>
        </div>
      </div>
      <div className="apix-card p-5 lg:col-span-2">
        <h3 className="font-bold">Détail du score</h3>
        <ul className="mt-3 space-y-3">
          {facteurs.map((f) => (
            <li key={f.critere}>
              <div className="flex items-center justify-between text-sm"><span className="font-semibold">{f.critere}{f.bloquant && <span className="ml-2 rounded bg-rose-100 px-1.5 text-[10px] font-bold uppercase text-[#9F1239]">Point bloquant</span>}</span><span className="tabular-nums text-muted-foreground">{f.points} / {f.max}</span></div>
              <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(f.points / f.max) * 100}%` }} /></div>
              <p className="mt-1 text-xs text-muted-foreground">{f.detail}</p>
            </li>
          ))}
        </ul>
        {d.appelOffre.criteres?.remarques && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-[#78350F]"><b>Points d&apos;attention de l&apos;avis : </b>{d.appelOffre.criteres.remarques}</p>}
      </div>
    </div>
  );
}

function L({ t, children }: { t: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-[11px] font-bold uppercase text-muted-foreground">{t}</span><div className="mt-1">{children}</div></label>;
}

function Avis({ d, maj }: { d: Donnees; maj: Maj }) {
  const ao = d.appelOffre;
  const [f, setF] = useState({
    titre: ao.titre, acheteur: ao.acheteur, bailleur: ao.bailleur ?? "", reference: ao.reference ?? "", source: ao.source ?? "", typeMission: ao.typeMission,
    dateLimite: ao.dateLimite ? new Date(ao.dateLimite).toISOString().slice(0, 16) : "", montantEstime: ao.montantEstime?.toString() ?? "", dureeJours: ao.dureeJours?.toString() ?? "",
    termesReference: ao.termesReference ?? "", referencesExigees: ao.criteres?.referencesExigees?.toString() ?? "",
    expertsCles: (ao.criteres?.expertsCles ?? []).map((e) => `${e.profil}${e.anneesMin ? ` (${e.anneesMin} ans)` : ""}`).join("\n"),
  });
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";
  const num = (x: string) => (x.trim() ? Number(x.replace(/\s/g, "")) : null);
  const enregistrer = () => maj({
    titre: f.titre, acheteur: f.acheteur, bailleur: f.bailleur, reference: f.reference, source: f.source, typeMission: f.typeMission,
    dateLimite: f.dateLimite ? new Date(f.dateLimite).toISOString() : null, montantEstime: num(f.montantEstime), dureeJours: num(f.dureeJours), termesReference: f.termesReference,
    criteres: {
      ...(ao.criteres ?? {}), referencesExigees: num(f.referencesExigees),
      expertsCles: f.expertsCles.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(.*?)\s*\((\d+)\s*ans?\)\s*$/); return m ? { profil: m[1], anneesMin: Number(m[2]) } : { profil: l, anneesMin: null }; }),
    },
  });
  return (
    <div className="apix-card p-5 space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <L t="Intitulé"><input className={champ} value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></L>
        <L t="Autorité contractante"><input className={champ} value={f.acheteur} onChange={(e) => setF({ ...f, acheteur: e.target.value })} /></L>
        <L t="Bailleur"><input className={champ} value={f.bailleur} onChange={(e) => setF({ ...f, bailleur: e.target.value })} /></L>
        <L t="Type de mission"><select className={champ} value={f.typeMission} onChange={(e) => setF({ ...f, typeMission: e.target.value })}>{Object.entries(TYPES_MISSION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></L>
        <L t="Référence de l'avis"><input className={champ} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></L>
        <L t="Date et heure limite"><input type="datetime-local" className={champ} value={f.dateLimite} onChange={(e) => setF({ ...f, dateLimite: e.target.value })} /></L>
        <L t="Budget estimé (FCFA)"><input className={champ} inputMode="numeric" value={f.montantEstime} onChange={(e) => setF({ ...f, montantEstime: e.target.value })} /></L>
        <L t="Durée (jours)"><input className={champ} inputMode="numeric" value={f.dureeJours} onChange={(e) => setF({ ...f, dureeJours: e.target.value })} /></L>
        <L t="Références similaires exigées"><input className={champ} inputMode="numeric" value={f.referencesExigees} onChange={(e) => setF({ ...f, referencesExigees: e.target.value })} /></L>
        <L t="Source"><input className={champ} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} /></L>
      </div>
      <L t="Experts clés exigés — un par ligne, ex. « Expert-comptable diplômé (10 ans) »"><textarea className={champ} rows={4} value={f.expertsCles} onChange={(e) => setF({ ...f, expertsCles: e.target.value })} /></L>
      <L t="Texte de l'avis et termes de référence"><textarea className={champ} rows={14} value={f.termesReference} onChange={(e) => setF({ ...f, termesReference: e.target.value })} /></L>
      <button onClick={enregistrer} className="apix-btn-primary inline-flex items-center gap-2"><Save className="h-4 w-4" />Enregistrer</button>
    </div>
  );
}

function Pieces({ d, maj }: { d: Donnees; maj: Maj }) {
  const [nouvelle, setNouvelle] = useState("");
  const [type, setType] = useState("OFFRE");
  const exigees = d.appelOffre.piecesExigees ?? [];
  const enregistrer = (liste: typeof exigees, m?: string) => maj({ piecesExigees: liste }, m);
  return (
    <div className="apix-card p-5 space-y-4">
      <p className="text-sm text-muted-foreground">Les pièces administratives sont vérifiées contre votre <Link href="/appels-offres/bibliotheque" className="underline">bibliothèque</Link> à la date limite de dépôt : une attestation qui expire avant cette date fait éliminer l&apos;offre. Cochez les pièces rédigées par le cabinet quand elles sont prêtes.</p>
      <ul className="divide-y divide-border">
        {d.conformite.lignes.map((l, i) => {
          const e = ETAT[l.etat] ?? ETAT.A_FOURNIR;
          return (
            <li key={i} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              {l.type === "OFFRE" ? (
                <input type="checkbox" checked={!!l.fournie} onChange={() => enregistrer(exigees.map((p, j) => (j === i ? { ...p, fournie: !p.fournie } : p)))} />
              ) : <e.icone className={cn("h-4 w-4", e.couleur)} />}
              <span className="min-w-0 flex-1">{l.libelle}</span>
              <span className={cn("text-xs font-semibold", e.couleur)}>{e.libelle}{l.piece?.expireLe ? ` · jusqu'au ${new Date(l.piece.expireLe).toLocaleDateString("fr-FR")}` : ""}</span>
              <button onClick={() => enregistrer(exigees.filter((_, j) => j !== i), "Pièce retirée")} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <input value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} placeholder="Ajouter une pièce exigée…" className="min-w-[220px] flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <option value="OFFRE">Rédigée par le cabinet</option>
          {Object.entries(TYPES_PIECE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button disabled={!nouvelle.trim()} onClick={async () => { if (await enregistrer([...exigees, { libelle: nouvelle.trim(), type, fournie: false }], "Pièce ajoutée")) setNouvelle(""); }} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"><Plus className="h-4 w-4" />Ajouter</button>
      </div>
    </div>
  );
}

function exporterWord(titre: string, sections: { titre: string; contenu: string }[]) {
  const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const corps = sections.map((s) => `<h2>${echap(s.titre)}</h2>${s.contenu.split(/\n{2,}/).map((p) => `<p>${echap(p).replace(/\n/g, "<br/>")}</p>`).join("")}`).join("");
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${echap(titre)}</title><style>body{font-family:Calibri,Arial;font-size:11pt}h1{font-size:18pt}h2{font-size:14pt;color:#1E3A5F;margin-top:18pt}</style></head><body><h1>Offre technique — ${echap(titre)}</h1>${corps}</body></html>`;
  const url = URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" }));
  const a = document.createElement("a"); a.href = url; a.download = `Offre technique - ${titre.replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, 80)}.doc`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Technique({ d, recharger, maj }: { d: Donnees; recharger: () => void; maj: Maj }) {
  const [sections, setSections] = useState(d.appelOffre.offreTechnique?.sections ?? []);
  const [redaction, setRedaction] = useState(false);
  const aCompleter = d.appelOffre.offreTechnique?.aCompleter ?? [];
  useEffect(() => { setSections(d.appelOffre.offreTechnique?.sections ?? []); }, [d.appelOffre.offreTechnique]);

  const rediger = async () => {
    if (sections.length && !(await confirmer("Remplacer l'offre technique actuelle par une nouvelle version rédigée par l'IA ?"))) return;
    setRedaction(true);
    try {
      const r = await fetch(`/api/appels-offres/${d.appelOffre.id}/rediger`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Rédaction impossible"); return; }
      toast.success("Première version rédigée : relisez-la et complétez les passages signalés."); recharger();
    } finally { setRedaction(false); }
  };
  return (
    <div className="space-y-4">
      <div className="apix-card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm text-muted-foreground max-w-2xl">L&apos;IA rédige une première version à partir des termes de référence, de vos références et de vos CV. Elle n&apos;invente rien : ce qui manque est signalé « [À COMPLÉTER] ».</p>
        <div className="flex gap-2">
          <button onClick={rediger} disabled={redaction} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{redaction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{redaction ? "Rédaction… (1 à 2 min)" : sections.length ? "Réécrire avec l'IA" : "Rédiger avec l'IA"}</button>
          {sections.length > 0 && <button onClick={() => exporterWord(d.appelOffre.titre, sections)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Download className="h-4 w-4" />Word</button>}
        </div>
      </div>
      {aCompleter.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-[#78350F]">
          <b>À compléter avant dépôt :</b>
          <ul className="mt-1 list-disc pl-5">{aCompleter.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      {sections.map((s, i) => (
        <div key={i} className="apix-card p-4 space-y-2">
          <input value={s.titre} onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, titre: e.target.value } : x)))} className="w-full bg-transparent text-base font-bold outline-none" />
          <textarea value={s.contenu} rows={Math.min(30, Math.max(6, s.contenu.split("\n").length + 2))} onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, contenu: e.target.value } : x)))} className="w-full rounded-lg border border-border bg-card p-3 text-sm leading-relaxed text-foreground" />
        </div>
      ))}
      <div className="flex gap-2">
        <button onClick={() => setSections([...sections, { titre: "Nouvelle section", contenu: "" }])} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Plus className="h-4 w-4" />Section</button>
        {sections.length > 0 && <button onClick={() => maj({ offreTechnique: { sections } }, "Offre technique enregistrée")} className="apix-btn-primary inline-flex items-center gap-2"><Save className="h-4 w-4" />Enregistrer</button>}
      </div>
    </div>
  );
}

function Financiere({ d, maj }: { d: Donnees; maj: Maj }) {
  const init = d.appelOffre.offreFinanciere;
  const [lignes, setLignes] = useState<LigneFinanciere[]>(init?.lignes?.length ? init.lignes : [{ profil: "Associé signataire", jours: 0, taux: 0, coutJournalier: null }, { profil: "Chef de mission", jours: 0, taux: 0, coutJournalier: null }, { profil: "Auditeur", jours: 0, taux: 0, coutJournalier: null }]);
  const [frais, setFrais] = useState(init?.fraisRemboursables ?? 0);
  const [tva, setTva] = useState(init?.tauxTva ?? 18);
  const [remise, setRemise] = useState(init?.remisePourcent ?? 0);
  const calc = useMemo(() => calculOffreFinanciere({ lignes, fraisRemboursables: frais, tauxTva: tva, remisePourcent: remise }), [lignes, frais, tva, remise]);
  const budget = d.appelOffre.montantEstime;
  const champ = "w-full rounded-md border border-border bg-card px-2 py-1.5 text-sm text-right tabular-nums";
  const num = (v: string) => Number(v.replace(/\s/g, "")) || 0;
  return (
    <div className="space-y-4">
      <div className="apix-card overflow-x-auto p-4">
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th className="py-2">Profil</th><th className="text-right">Jours</th><th className="text-right">Taux journalier</th><th className="text-right">Coût interne / jour</th><th className="text-right">Montant</th><th /></tr></thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-1.5 pr-2"><input list="profils-cv" value={l.profil} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, profil: e.target.value } : x)))} className="w-full rounded-md border border-border bg-card px-2 py-1.5 text-sm" /></td>
                <td className="w-20 px-1"><input className={champ} inputMode="decimal" value={l.jours || ""} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, jours: num(e.target.value) } : x)))} /></td>
                <td className="w-36 px-1"><input className={champ} inputMode="numeric" value={l.taux || ""} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, taux: num(e.target.value) } : x)))} /></td>
                <td className="w-36 px-1"><input className={champ} inputMode="numeric" placeholder="facultatif" value={l.coutJournalier ?? ""} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, coutJournalier: e.target.value.trim() ? num(e.target.value) : null } : x)))} /></td>
                <td className="w-36 text-right tabular-nums">{fcfa(l.jours * l.taux)}</td>
                <td className="w-8 text-right"><button onClick={() => setLignes(lignes.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="profils-cv">{d.cvs.map((c) => <option key={c.id} value={`${c.titre} — ${c.nom}`} />)}</datalist>
        <button onClick={() => setLignes([...lignes, { profil: "", jours: 0, taux: 0, coutJournalier: null }])} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Ajouter un profil</button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="apix-card p-4 space-y-2 text-sm">
          <label className="flex items-center justify-between gap-3">Frais remboursables (déplacements, per diem…)<input className={cn(champ, "w-40")} inputMode="numeric" value={frais || ""} onChange={(e) => setFrais(num(e.target.value))} /></label>
          <label className="flex items-center justify-between gap-3">Remise commerciale (%)<input className={cn(champ, "w-40")} inputMode="decimal" value={remise || ""} onChange={(e) => setRemise(num(e.target.value))} /></label>
          <label className="flex items-center justify-between gap-3">TVA<select value={tva} onChange={(e) => setTva(Number(e.target.value))} className="w-40 rounded-md border border-border bg-card px-2 py-1.5 text-sm"><option value={18}>18 %</option><option value={0}>Exonéré (financement extérieur)</option></select></label>
        </div>
        <div className="apix-card p-4 text-sm space-y-1.5">
          <div className="flex justify-between"><span>Honoraires ({calc.joursTotal} jours)</span><b className="tabular-nums">{fcfa(calc.honorairesBruts)}</b></div>
          {calc.remise > 0 && <div className="flex justify-between text-muted-foreground"><span>Remise</span><span className="tabular-nums">− {fcfa(calc.remise)}</span></div>}
          <div className="flex justify-between"><span>Frais</span><span className="tabular-nums">{fcfa(calc.frais)}</span></div>
          <div className="flex justify-between border-t border-border pt-1.5"><span>Total HT</span><b className="tabular-nums">{fcfa(calc.totalHT)}</b></div>
          <div className="flex justify-between"><span>TVA {calc.tauxTva} %</span><span className="tabular-nums">{fcfa(calc.tva)}</span></div>
          <div className="flex justify-between text-base"><span className="font-bold">Total TTC</span><b className="tabular-nums">{fcfa(calc.totalTTC)}</b></div>
          {calc.marge !== null && <div className={cn("flex justify-between", (calc.tauxMarge ?? 0) < 20 ? "text-[#B91C1C]" : "text-[#047857]")}><span>Marge sur honoraires</span><b>{fcfa(calc.marge)} ({calc.tauxMarge} %)</b></div>}
          {budget ? <div className={cn("flex justify-between", calc.totalHT > budget ? "text-[#B91C1C]" : "text-muted-foreground")}><span>Budget annoncé</span><span>{fcfa(budget)}{calc.totalHT > budget ? " — offre au-dessus" : ""}</span></div> : null}
        </div>
      </div>
      <button onClick={() => maj({ offreFinanciere: { lignes, fraisRemboursables: frais, tauxTva: tva, remisePourcent: remise } }, "Offre financière enregistrée")} className="apix-btn-primary inline-flex items-center gap-2"><Save className="h-4 w-4" />Enregistrer l&apos;offre financière</button>
    </div>
  );
}

function Resultat({ d, maj }: { d: Donnees; maj: Maj }) {
  const ao = d.appelOffre;
  const [f, setF] = useState({ prixGagnant: ao.prixGagnant?.toString() ?? "", attributaire: ao.attributaire ?? "", motifResultat: ao.motifResultat ?? "" });
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm";
  return (
    <div className="apix-card p-5 space-y-4">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => maj({ statut: "SOUMIS" }, "Offre marquée soumise")} className="rounded-lg border border-border px-3 py-2 text-sm font-bold">Offre déposée</button>
        <button onClick={() => maj({ statut: "GAGNE" }, "Bravo : marché gagné")} className="rounded-lg bg-[#047857] px-3 py-2 text-sm font-bold text-[#FFFFFF]">Gagné</button>
        <button onClick={() => maj({ statut: "PERDU" }, "Résultat enregistré")} className="rounded-lg border border-border px-3 py-2 text-sm font-bold text-[#B91C1C]">Perdu</button>
      </div>
      <p className="text-sm">Notre offre : <b>{fcfa(ao.prixPropose)}</b> HT</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className={champ} placeholder="Attributaire" value={f.attributaire} onChange={(e) => setF({ ...f, attributaire: e.target.value })} />
        <input className={champ} inputMode="numeric" placeholder="Prix de l'attributaire (FCFA HT)" value={f.prixGagnant} onChange={(e) => setF({ ...f, prixGagnant: e.target.value })} />
      </div>
      <textarea className={champ} rows={4} placeholder="Ce qu'on retient : notes obtenues, motifs du rejet, points à améliorer pour la prochaine fois…" value={f.motifResultat} onChange={(e) => setF({ ...f, motifResultat: e.target.value })} />
      <button onClick={() => maj({ attributaire: f.attributaire, prixGagnant: f.prixGagnant.trim() ? Number(f.prixGagnant.replace(/\s/g, "")) : null, motifResultat: f.motifResultat }, "Résultat enregistré")} className="apix-btn-primary inline-flex items-center gap-2"><Save className="h-4 w-4" />Enregistrer</button>
    </div>
  );
}
