"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TELEPHONE_AFFICHE, TELEPHONE_LIEN, WHATSAPP_LIEN } from "@/lib/contact";
import Link from "next/link";
import { ArrowRight, HelpCircle, Loader2, Send } from "lucide-react";
import { toast } from "@/lib/toast";
import { ParcoursCarte } from "@/components/univers/ParcoursCarte";
import type { Parcours } from "@/lib/navigation/univers";

type Reponse = { question: string; reponse: string | null; ecrans: { href: string; label: string; desc?: string; univers: string; groupe: string }[]; parcours: Parcours[] };
const EXEMPLES = ["Comment déclarer la TVA du mois ?", "Où importer les relevés bancaires ?", "Comment faire la paie et payer les salariés ?", "Comment produire la liasse fiscale ?", "Comment relancer un client pour des pièces ?"];

function Aide() {
  const [question, setQuestion] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [r, setR] = useState<Reponse | null>(null);
  const params = useSearchParams();
  const lance = useRef(false);
  const demander = async (q = question) => {
    if (q.trim().length < 3) return;
    setQuestion(q); setOccupe(true);
    try {
      const res = await fetch("/api/agents/aide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error ?? "Aide indisponible."); return; }
      setR(d);
    } finally { setOccupe(false); }
  };
  // Question transmise dans l'adresse (?q=…) : posée automatiquement à l'ouverture.
  useEffect(() => { const q = params.get("q"); if (q && !lance.current) { lance.current = true; void demander(q); } });
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Aide</p>
        <h1 className="page-title flex items-center gap-2"><HelpCircle className="h-6 w-6" /> Comment faire… ?</h1>
        <p className="page-subtitle">Posez votre question avec vos mots : l&apos;assistant vous indique l&apos;écran à ouvrir et, s&apos;il existe, le parcours guidé pas à pas.</p>
      </header>
      <form onSubmit={(e) => { e.preventDefault(); void demander(); }} className="flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex. : comment rapprocher la banque ?" aria-label="Votre question" className="flex-1 rounded-xl border border-border bg-background px-4 py-3 text-base outline-none focus:border-primary" />
        <button type="submit" disabled={occupe} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-60">{occupe ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Demander</button>
      </form>
      {!r && <div className="flex flex-wrap gap-2">{EXEMPLES.map((x) => <button key={x} type="button" onClick={() => demander(x)} className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary">{x}</button>)}</div>}
      {r && (
        <section className="space-y-4">
          {r.reponse && <p className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed">{r.reponse}</p>}
          {r.ecrans.length === 0 && r.parcours.length === 0 && <p className="rounded-2xl border border-border bg-card p-4 text-sm">Je n&apos;ai pas trouvé d&apos;écran qui réponde à cette question. Essayez d&apos;autres mots, ou parcourez les <Link href="/univers" className="font-bold text-primary">univers et modules</Link>.</p>}
          {r.parcours.length > 0 && <div className="grid gap-4 md:grid-cols-2">{r.parcours.map((p) => <ParcoursCarte key={p.id} parcours={p} />)}</div>}
          {r.ecrans.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-bold">Écrans utiles</h2>
              <ul className="grid gap-2 sm:grid-cols-2">{r.ecrans.map((e) => (
                <li key={e.href}><Link href={e.href} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 hover:border-primary">
                  <span><span className="block text-sm font-semibold">{e.label}</span><span className="block text-xs text-muted-foreground">{e.univers} › {e.groupe}{e.desc ? ` — ${e.desc}` : ""}</span></span>
                  <ArrowRight size={15} className="mt-1 shrink-0 text-primary" />
                </Link></li>
              ))}</ul>
            </div>
          )}
        </section>
      )}
      <aside className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p className="font-bold">Besoin de parler à quelqu&apos;un ?</p>
        <p className="mt-1 text-muted-foreground">L&apos;équipe Cabinet 360 répond au <a href={TELEPHONE_LIEN} className="font-semibold text-primary">{TELEPHONE_AFFICHE}</a>, par téléphone ou <a href={WHATSAPP_LIEN} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">sur WhatsApp</a>.</p>
      </aside>
    </div>
  );
}

export default function AidePage() {
  return <Suspense fallback={null}><Aide /></Suspense>;
}
