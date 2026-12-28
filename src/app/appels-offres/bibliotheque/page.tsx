"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, Trash2, Import, AlertTriangle } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { TYPES_MISSION, TYPES_PIECE } from "@/lib/appels-offres/regles";
import { confirmer } from "@/components/ui/Confirmation";

type Piece = { id: string; type: keyof typeof TYPES_PIECE; libelle: string; delivreeLe: string | null; expireLe: string | null };
type Ref = { id: string; intitule: string; client: string; bailleur: string | null; typeMission: keyof typeof TYPES_MISSION; annee: number; montant: number | null; missionId: string | null };
type Cv = { id: string; nom: string; titre: string; anneesExperience: number; diplomes: string[]; competences: string[]; langues: string[]; tauxJournalier: number | null };

const fcfa = (n: number | null) => (n == null ? "" : `${Math.round(n).toLocaleString("fr-FR")} FCFA`);
const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";

function etatPiece(expire: string | null) {
  if (!expire) return { texte: "Sans expiration", couleur: "text-muted-foreground" };
  const j = Math.ceil((Date.parse(expire) - Date.now()) / 86_400_000);
  if (j < 0) return { texte: `Expirée depuis ${-j} j`, couleur: "text-[#B91C1C]" };
  if (j <= 30) return { texte: `Expire dans ${j} j`, couleur: "text-[#B45309]" };
  return { texte: `Valide jusqu'au ${new Date(expire).toLocaleDateString("fr-FR")}`, couleur: "text-[#047857]" };
}

export default function BibliothequePage() {
  const [d, setD] = useState<{ pieces: Piece[]; references: Ref[]; cvs: Cv[]; alertes: number } | null>(null);
  const [onglet, setOnglet] = useState<"pieces" | "references" | "cvs">("pieces");
  const charger = useCallback(() => { fetch("/api/appels-offres/bibliotheque").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  useEffect(() => { charger(); }, [charger]);

  const ajouter = async (corps: Record<string, unknown>) => {
    const r = await fetch("/api/appels-offres/bibliotheque", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const j = await r.json();
    if (!r.ok) { toast.error(j.error || "Ajout impossible"); return false; }
    charger(); return j;
  };
  const supprimer = async (genre: string, id: string) => {
    if (!(await confirmer("Supprimer cet élément de la bibliothèque ?"))) return;
    const r = await fetch(`/api/appels-offres/bibliotheque?genre=${genre}&id=${id}`, { method: "DELETE" });
    if (r.ok) charger(); else toast.error("Suppression impossible");
  };

  return (
    <div className="space-y-5">
      <Link href="/appels-offres" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Appels d&apos;offres</Link>
      <div>
        <h2 className="page-title">Bibliothèque de soumission</h2>
        <p className="page-subtitle">Tout ce que chaque dossier redemande : pièces administratives à jour, références avec attestations, CV des experts. Saisi une fois, réutilisé partout.</p>
      </div>
      {d && d.alertes > 0 && <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-[#78350F]"><AlertTriangle className="h-4 w-4" />{d.alertes} pièce(s) expirée(s) ou expirant dans les 30 jours : renouvelez-les avant le prochain dépôt.</div>}
      <div className="flex gap-1 border-b border-border">
        {([["pieces", `Pièces administratives (${d?.pieces.length ?? 0})`], ["references", `Références (${d?.references.length ?? 0})`], ["cvs", `CV des experts (${d?.cvs.length ?? 0})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setOnglet(k)} className={cn("px-3 py-2 text-sm font-semibold border-b-2", onglet === k ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{l}</button>
        ))}
      </div>
      {!d ? <Loader2 className="h-5 w-5 animate-spin" /> : onglet === "pieces" ? <Pieces d={d.pieces} ajouter={ajouter} supprimer={(id) => supprimer("piece", id)} />
        : onglet === "references" ? <References d={d.references} ajouter={ajouter} supprimer={(id) => supprimer("reference", id)} />
        : <Cvs d={d.cvs} ajouter={ajouter} supprimer={(id) => supprimer("cv", id)} />}
    </div>
  );
}

type Ajouter = (c: Record<string, unknown>) => Promise<false | Record<string, unknown>>;

function Pieces({ d, ajouter, supprimer }: { d: Piece[]; ajouter: Ajouter; supprimer: (id: string) => void }) {
  const [f, setF] = useState({ type: "ATTESTATION_FISCALE", libelle: TYPES_PIECE.ATTESTATION_FISCALE as string, delivreeLe: "", expireLe: "" });
  return (
    <div className="space-y-4">
      <div className="apix-card divide-y divide-border">
        {d.length === 0 && <p className="p-4 text-sm text-muted-foreground">Aucune pièce. Commencez par l&apos;attestation fiscale, l&apos;attestation sociale et l&apos;inscription à l&apos;Ordre : ce sont les plus souvent exigées.</p>}
        {d.map((p) => { const e = etatPiece(p.expireLe); return (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1"><div className="font-semibold">{p.libelle}</div><div className="text-xs text-muted-foreground">{TYPES_PIECE[p.type]}{p.delivreeLe ? ` · délivrée le ${new Date(p.delivreeLe).toLocaleDateString("fr-FR")}` : ""}</div></div>
            <span className={cn("text-xs font-semibold", e.couleur)}>{e.texte}</span>
            <button onClick={() => supprimer(p.id)} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button>
          </div>
        ); })}
      </div>
      <div className="apix-card grid grid-cols-1 md:grid-cols-5 gap-2 p-4">
        <select className={champ} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, libelle: TYPES_PIECE[e.target.value as keyof typeof TYPES_PIECE] })}>{Object.entries(TYPES_PIECE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className={cn(champ, "md:col-span-2")} value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} placeholder="Libellé" />
        <label className="text-[11px] text-muted-foreground">Délivrée le<input type="date" className={champ} value={f.delivreeLe} onChange={(e) => setF({ ...f, delivreeLe: e.target.value })} /></label>
        <label className="text-[11px] text-muted-foreground">Expire le<input type="date" className={champ} value={f.expireLe} onChange={(e) => setF({ ...f, expireLe: e.target.value })} /></label>
        <button onClick={async () => { if (await ajouter({ genre: "piece", ...f, delivreeLe: f.delivreeLe || null, expireLe: f.expireLe || null })) setF({ ...f, delivreeLe: "", expireLe: "" }); }} className="apix-btn-primary inline-flex items-center justify-center gap-2 md:col-span-5"><Plus className="h-4 w-4" />Ajouter la pièce</button>
      </div>
    </div>
  );
}

function References({ d, ajouter, supprimer }: { d: Ref[]; ajouter: Ajouter; supprimer: (id: string) => void }) {
  const [f, setF] = useState({ intitule: "", client: "", bailleur: "", typeMission: "AUDIT", annee: String(new Date().getFullYear()), montant: "", description: "" });
  const [import_, setImport] = useState(false);
  return (
    <div className="space-y-4">
      <button disabled={import_} onClick={async () => { setImport(true); const j = await ajouter({ genre: "references-depuis-missions" }); setImport(false); if (j) toast.success(`${(j as { ajoutees: number }).ajoutees} référence(s) reprise(s) des missions terminées`); }} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold">{import_ ? <Loader2 className="h-4 w-4 animate-spin" /> : <Import className="h-4 w-4" />}Reprendre les missions terminées</button>
      <div className="apix-card divide-y divide-border">
        {d.length === 0 && <p className="p-4 text-sm text-muted-foreground">Aucune référence. Les références similaires sont le critère le plus souvent éliminatoire.</p>}
        {d.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1"><div className="font-semibold">{r.intitule}</div><div className="text-xs text-muted-foreground">{r.client}{r.bailleur ? ` · ${r.bailleur}` : ""} · {TYPES_MISSION[r.typeMission] ?? r.typeMission} · {r.annee}{r.montant ? ` · ${fcfa(r.montant)}` : ""}{r.missionId ? " · issue d'une mission" : ""}</div></div>
            <button onClick={() => supprimer(r.id)} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <div className="apix-card grid grid-cols-1 md:grid-cols-3 gap-2 p-4">
        <input className={cn(champ, "md:col-span-2")} placeholder="Intitulé de la mission" value={f.intitule} onChange={(e) => setF({ ...f, intitule: e.target.value })} />
        <select className={champ} value={f.typeMission} onChange={(e) => setF({ ...f, typeMission: e.target.value })}>{Object.entries(TYPES_MISSION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className={champ} placeholder="Client" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} />
        <input className={champ} placeholder="Bailleur (facultatif)" value={f.bailleur} onChange={(e) => setF({ ...f, bailleur: e.target.value })} />
        <div className="flex gap-2"><input className={champ} inputMode="numeric" placeholder="Année" value={f.annee} onChange={(e) => setF({ ...f, annee: e.target.value })} /><input className={champ} inputMode="numeric" placeholder="Montant" value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} /></div>
        <textarea className={cn(champ, "md:col-span-3")} rows={2} placeholder="Description : objectifs, livrables, résultats (utilisée par l'IA pour rédiger les offres)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <button onClick={async () => { if (await ajouter({ genre: "reference", ...f, annee: Number(f.annee), montant: f.montant ? Number(f.montant.replace(/\s/g, "")) : null })) setF({ ...f, intitule: "", client: "", bailleur: "", montant: "", description: "" }); }} className="apix-btn-primary inline-flex items-center justify-center gap-2 md:col-span-3"><Plus className="h-4 w-4" />Ajouter la référence</button>
      </div>
    </div>
  );
}

function Cvs({ d, ajouter, supprimer }: { d: Cv[]; ajouter: Ajouter; supprimer: (id: string) => void }) {
  const [f, setF] = useState({ nom: "", titre: "", anneesExperience: "", diplomes: "", competences: "", langues: "Français", tauxJournalier: "" });
  return (
    <div className="space-y-4">
      <div className="apix-card divide-y divide-border">
        {d.length === 0 && <p className="p-4 text-sm text-muted-foreground">Aucun CV. Les experts clés pèsent souvent pour un tiers de la note technique.</p>}
        {d.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1"><div className="font-semibold">{c.nom} — {c.titre}</div><div className="text-xs text-muted-foreground">{c.anneesExperience} ans · {c.diplomes.join(", ")}{c.competences.length ? ` · ${c.competences.join(", ")}` : ""}{c.tauxJournalier ? ` · ${fcfa(c.tauxJournalier)}/jour` : ""}</div></div>
            <button onClick={() => supprimer(c.id)} className="text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <div className="apix-card grid grid-cols-1 md:grid-cols-3 gap-2 p-4">
        <input className={champ} placeholder="Nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
        <input className={champ} placeholder="Titre (ex. Expert-comptable diplômé)" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
        <input className={champ} inputMode="numeric" placeholder="Années d'expérience" value={f.anneesExperience} onChange={(e) => setF({ ...f, anneesExperience: e.target.value })} />
        <input className={champ} placeholder="Diplômes (séparés par des virgules)" value={f.diplomes} onChange={(e) => setF({ ...f, diplomes: e.target.value })} />
        <input className={champ} placeholder="Compétences (audit de projets, ISA, SYSCOHADA…)" value={f.competences} onChange={(e) => setF({ ...f, competences: e.target.value })} />
        <div className="flex gap-2"><input className={champ} placeholder="Langues" value={f.langues} onChange={(e) => setF({ ...f, langues: e.target.value })} /><input className={champ} inputMode="numeric" placeholder="Taux / jour" value={f.tauxJournalier} onChange={(e) => setF({ ...f, tauxJournalier: e.target.value })} /></div>
        <button onClick={async () => { if (await ajouter({ genre: "cv", ...f, anneesExperience: Number(f.anneesExperience) || 0, tauxJournalier: f.tauxJournalier ? Number(f.tauxJournalier.replace(/\s/g, "")) : null })) setF({ nom: "", titre: "", anneesExperience: "", diplomes: "", competences: "", langues: "Français", tauxJournalier: "" }); }} className="apix-btn-primary inline-flex items-center justify-center gap-2 md:col-span-3"><Plus className="h-4 w-4" />Ajouter le CV</button>
      </div>
    </div>
  );
}
