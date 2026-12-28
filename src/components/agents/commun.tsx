"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, ShieldAlert, Volume2, Square } from "lucide-react";
import { cn } from "@/lib/utils";

export type Dossier = { id: string; nom: string };

/** Dossiers actifs du cabinet, pour les sélecteurs des agents. */
export function useDossiers() {
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => {
      const l = (d.clients ?? []) as { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null }[];
      setDossiers(l.map((c) => ({ id: c.id, nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client" })));
    }).catch(() => setDossiers([]));
  }, []);
  return dossiers;
}

export function SelecteurDossier({ dossiers, valeur, onChange, libelle = "Dossier" }: { dossiers: Dossier[]; valeur: string; onChange: (v: string) => void; libelle?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
      {libelle}
      <select value={valeur} onChange={(e) => onChange(e.target.value)} className="min-w-[240px] rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
        <option value="">— Choisir un dossier —</option>
        {dossiers.map((d) => <option key={d.id} value={d.id}>{d.nom}</option>)}
      </select>
    </label>
  );
}

export type ConstatAff = { niveau: "alerte" | "attention" | "info"; titre: string; detail: string; faits?: string[] };
const STYLES = {
  alerte: { icone: AlertTriangle, classe: "border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200", libelle: "Alerte" },
  attention: { icone: AlertTriangle, classe: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200", libelle: "À surveiller" },
  info: { icone: Info, classe: "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200", libelle: "Information" },
} as const;

export function ListeConstats({ constats }: { constats: ConstatAff[] }) {
  if (!constats.length) return <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={16} /> Aucun point d&apos;attention relevé.</p>;
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {constats.map((c, i) => { const s = STYLES[c.niveau]; const I = s.icone; return (
        <li key={i} className={cn("rounded-xl border p-3", s.classe)}>
          <p className="flex items-center gap-2 text-sm font-bold"><I size={15} /> {c.titre}</p>
          <p className="mt-1 text-xs">{c.detail}</p>
          {c.faits && c.faits.length > 0 && <p className="mt-1 text-[10px] opacity-70">Sources : {c.faits.join(", ")}</p>}
        </li>); })}
    </ul>
  );
}

export type Verif = { chiffres: number; retrouves: number; nonRetrouves: string[]; referencesInconnues: string[]; fiable: boolean } | null;

/** Résultat du contrôle par le superviseur : chaque chiffre de la note retrouvé dans les faits calculés. */
export function BadgeVerification({ verification, redigeeParIA }: { verification: Verif; redigeeParIA: boolean }) {
  if (!redigeeParIA) return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300"><ShieldCheck size={13} /> Calcul direct, sans IA</span>;
  if (!verification) return null;
  return verification.fiable
    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800" title="Chaque chiffre de la note a été retrouvé dans les écritures du dossier."><ShieldCheck size={13} /> Vérifiée : {verification.retrouves} chiffre(s) sur {verification.chiffres} retrouvés dans les écritures</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-800" title="Des chiffres de la note ne se retrouvent pas dans les écritures : à contrôler avant tout usage."><ShieldAlert size={13} /> À vérifier : {[...verification.nonRetrouves, ...verification.referencesInconnues].join(", ")} non retrouvé(s)</span>;
}

/** Lecture à voix haute par le navigateur (aucun coût, rien n'est envoyé à un serveur). */
export function BoutonEcouter({ texte }: { texte: string }) {
  const [lecture, setLecture] = useState(false);
  const dispo = typeof window !== "undefined" && "speechSynthesis" in window;
  const enCours = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => () => { if (dispo) window.speechSynthesis.cancel(); }, [dispo]);
  if (!dispo) return null;
  const propre = texte.replace(/\[F\d+\]/g, "").replace(/[#*_>-]/g, " ").replace(/FCFA/g, "francs CFA");
  return (
    <button type="button" onClick={() => {
      if (lecture) { window.speechSynthesis.cancel(); setLecture(false); return; }
      const u = new SpeechSynthesisUtterance(propre); u.lang = "fr-FR"; u.rate = 1;
      u.onend = () => setLecture(false); enCours.current = u;
      window.speechSynthesis.speak(u); setLecture(true);
    }} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">
      {lecture ? <><Square size={13} /> Arrêter</> : <><Volume2 size={13} /> Écouter</>}
    </button>
  );
}

/** Rendu léger d'une note : titres, puces, paragraphes ; les références [Fx] en exposant discret. */
export function Note({ texte }: { texte: string }) {
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {texte.split("\n").map((l, i) => {
        const t = l.trim();
        if (!t) return <div key={i} className="h-1" />;
        const html = t.replace(/^#+\s*/, "").replace(/^[-•*]\s+/, "");
        const morceaux = html.split(/(\[F\d+\])/g).map((m, j) => /^\[F\d+\]$/.test(m) ? <sup key={j} className="ml-0.5 text-[10px] font-semibold text-primary">{m.slice(1, -1)}</sup> : m.replace(/\*\*/g, ""));
        if (/^#/.test(t) || (i === 0 && !/^[-•*]/.test(t))) return <p key={i} className="font-bold">{morceaux}</p>;
        if (/^[-•*]\s+/.test(t)) return <p key={i} className="pl-4 before:-ml-3 before:mr-2 before:content-['•']">{morceaux}</p>;
        return <p key={i}>{morceaux}</p>;
      })}
    </div>
  );
}
