"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, ExternalLink, Lightbulb, Loader2, Target, XCircle } from "lucide-react";
import { toast } from "@/lib/toast";
import type { Lecon } from "@/lib/academie/contenu";

type P = { id: string; numero: number; titre: string; couleur: string; pourQui: string; resume: string; lecons: Lecon[] };
type Q = { question: string; options: string[] };
type Correction = { score: number; reussi: boolean; corrections: { juste: boolean; bonne: number; explication: string }[] };

export function ParcoursAcademie({ parcours, quiz, suivant }: { parcours: P; quiz: Q[]; suivant: { id: string; titre: string } | null }) {
  const [faites, setFaites] = useState<Set<string>>(new Set());
  const [meilleur, setMeilleur] = useState<number | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(parcours.lecons[0]?.id ?? null);
  const [reponses, setReponses] = useState<number[]>(quiz.map(() => -1));
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [occupe, setOccupe] = useState(false);

  const appliquer = (d: { leconsTerminees?: string[]; meilleursScores?: Record<string, number> }) => {
    if (d.leconsTerminees) setFaites(new Set(d.leconsTerminees));
    if (d.meilleursScores) setMeilleur(d.meilleursScores[parcours.id] ?? null);
  };
  useEffect(() => { fetch("/api/academie").then((r) => r.json()).then(appliquer).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const basculer = async (id: string) => {
    const r = await fetch("/api/academie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: faites.has(id) ? "rouvrir" : "terminer", leconId: id }) });
    if (r.ok) appliquer(await r.json());
    const i = parcours.lecons.findIndex((l) => l.id === id);
    if (!faites.has(id) && parcours.lecons[i + 1]) setOuverte(parcours.lecons[i + 1].id);
  };
  const envoyerQuiz = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/academie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "quiz", parcoursId: parcours.id, reponses }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error); return; }
      setCorrection(d); setMeilleur((m) => Math.max(m ?? 0, d.score));
      if (d.certifieLe) toast.success("Tous les parcours sont validés : votre certificat est prêt.");
    } finally { setOccupe(false); }
  };

  const nbFaites = parcours.lecons.filter((l) => faites.has(l.id)).length;
  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <Link href="/academie" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft size={14} /> Tous les parcours</Link>
      <div className="rounded-2xl px-6 py-5 text-[#FFFFFF]" style={{ background: parcours.couleur }}>
        <p className="text-xs font-bold uppercase tracking-wide opacity-80">Parcours {parcours.numero} · {parcours.pourQui}</p>
        <h1 className="text-2xl font-bold">{parcours.titre}</h1>
        <p className="mt-1 text-sm opacity-90">{parcours.resume}</p>
        <p className="mt-3 text-xs opacity-90">{nbFaites}/{parcours.lecons.length} leçons faites{meilleur != null ? ` · meilleur quiz : ${meilleur} %` : ""}</p>
      </div>

      <div className="space-y-3">
        {parcours.lecons.map((l, i) => {
          const ok = faites.has(l.id);
          return (
            <div key={l.id} className="apix-card">
              <button onClick={() => setOuverte(ouverte === l.id ? null : l.id)} className="flex w-full items-center gap-3 p-4 text-left">
                {ok ? <CheckCircle2 className="text-[#065F46] shrink-0" size={20} /> : <Circle className="text-muted-foreground shrink-0" size={20} />}
                <span className="flex-1 font-semibold">Leçon {i + 1} · {l.titre}</span>
                <span className="text-xs text-muted-foreground">{l.minutes} min</span>
              </button>
              {ouverte === l.id && (
                <div className="space-y-4 border-t border-border px-5 py-4 text-sm">
                  <p className="flex items-start gap-2"><Target size={16} className="mt-0.5 shrink-0 text-primary" /><span><b>Objectif.</b> {l.objectif}</span></p>
                  <ol className="list-decimal space-y-1.5 pl-6">{l.etapes.map((e, k) => <li key={k}>{e}</li>)}</ol>
                  <div className="rounded-lg bg-muted/60 p-3">
                    <p className="font-semibold">Exercice dans l&apos;application</p>
                    <p className="mt-1">{l.exercice.consigne}</p>
                    <Link href={l.exercice.lien} target="_blank" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary">Ouvrir l&apos;écran <ExternalLink size={13} /></Link>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[#78350F]">
                    <p className="flex items-center gap-1 font-semibold"><Lightbulb size={14} /> À retenir</p>
                    <ul className="mt-1 list-disc pl-5">{l.aRetenir.map((a, k) => <li key={k}>{a}</li>)}</ul>
                  </div>
                  <button onClick={() => basculer(l.id)} className={ok ? "text-sm underline text-muted-foreground" : "apix-btn-primary text-sm"}>{ok ? "Marquer comme à revoir" : "J'ai terminé cette leçon"}</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="apix-card p-5 space-y-4">
        <h2 className="text-lg font-bold">Quiz du parcours</h2>
        <p className="text-sm text-muted-foreground">{quiz.length} questions · 80 % pour valider · autant d&apos;essais que nécessaire.</p>
        {quiz.map((q, i) => (
          <div key={i} className="space-y-2">
            <p className="font-medium">{i + 1}. {q.question}</p>
            <div className="grid gap-1.5">
              {q.options.map((o, k) => {
                const c = correction?.corrections[i];
                const style = c ? (k === c.bonne ? "border-[#059669] bg-emerald-50" : k === reponses[i] ? "border-[#DC2626] bg-red-50" : "border-border") : reponses[i] === k ? "border-primary bg-primary/5" : "border-border";
                return <button key={k} disabled={!!correction} onClick={() => setReponses(reponses.map((r, j) => (j === i ? k : r)))} className={`rounded-lg border px-3 py-2 text-left text-sm ${style}`}>{o}</button>;
              })}
            </div>
            {correction && <p className={`flex items-start gap-1 text-xs ${correction.corrections[i].juste ? "text-[#065F46]" : "text-[#B91C1C]"}`}>{correction.corrections[i].juste ? <CheckCircle2 size={13} className="mt-0.5" /> : <XCircle size={13} className="mt-0.5" />}{correction.corrections[i].explication}</p>}
          </div>
        ))}
        {!correction ? (
          <button onClick={envoyerQuiz} disabled={occupe || reponses.some((r) => r < 0)} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{occupe && <Loader2 size={16} className="animate-spin" />} Valider mes réponses</button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className={`font-bold ${correction.reussi ? "text-[#065F46]" : "text-[#B45309]"}`}>{correction.score} % — {correction.reussi ? "parcours validé" : "pas encore : relisez les explications et recommencez"}</p>
            <button onClick={() => { setCorrection(null); setReponses(quiz.map(() => -1)); }} className="rounded-lg border border-border px-3 py-1.5 text-sm">Recommencer</button>
            {correction.reussi && suivant && <Link href={`/academie/${suivant.id}`} className="apix-btn-primary inline-flex items-center gap-1 text-sm">Parcours suivant : {suivant.titre} <ArrowRight size={14} /></Link>}
            {correction.reussi && !suivant && <Link href="/academie" className="apix-btn-primary text-sm">Retour à l&apos;Académie</Link>}
          </div>
        )}
      </div>
    </div>
  );
}
