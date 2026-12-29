"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, CheckCircle2, Copy, FileText, Info, ShieldAlert } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";
import { EditeurSection } from "@/components/cac/EditeurSection";
import { appel, dateFr, Pastille } from "@/components/financement/ui";
import { SECTIONS, type CleSection, type Constat, type Sections, type ValeurSection } from "@/lib/cac/dossier-config";
import { toast } from "@/lib/toast";

// Dossier annuel d'un mandat : synthèse des points bloquants, sections ISA, calendrier légal et lettres.

type Evaluation = { parSection: { cle: CleSection; titre: string; constats: Constat[] }[]; croises: Constat[]; bloquants: number; commencees: number; total: number; pretPourRapport: boolean };
type Reponse = {
  dossier: { id: string; clientId: string; exercice: number; statut: string; sections: Sections | null };
  client: string; forme: string | null; evaluation: Evaluation; normesRevisees: boolean; debutExercice: string;
  calendrier: { cle: string; libelle: string; date: string }[];
  propositions: { balance: boolean; indicateursContinuite: Record<string, string>[]; postesAnalytiques: Record<string, string>[] };
  lettres: { affirmation: string; recommandations: string };
};
const ICONE = { INFO: Info, ATTENTION: AlertTriangle, BLOQUANT: ShieldAlert };
const COULEUR = { INFO: "text-sky-600", ATTENTION: "text-amber-600", BLOQUANT: "text-rose-600" };

function ListeConstats({ constats }: { constats: Constat[] }) {
  if (!constats.length) return <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Rien à signaler.</p>;
  return <ul className="space-y-1.5">{constats.map((c, i) => { const I = ICONE[c.gravite]; return <li key={i} className="flex gap-2 text-sm"><I className={`mt-0.5 h-4 w-4 shrink-0 ${COULEUR[c.gravite]}`} /> {c.texte}</li>; })}</ul>;
}

function Lettre({ titre, texte }: { titre: string; texte: string }) {
  return (
    <div className="apix-card p-5">
      <div className="mb-2 flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" /> {titre}</p><button type="button" className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs" onClick={() => navigator.clipboard.writeText(texte).then(() => toast.success("Texte copié."))}><Copy className="h-3 w-3" /> Copier</button></div>
      <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-3 font-serif text-sm leading-relaxed">{texte}</pre>
    </div>
  );
}

export default function DossierCacPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<Reponse | null>(null);
  const [onglet, setOnglet] = useState<"SYNTHESE" | CleSection | "LETTRES">("SYNTHESE");
  const charger = useCallback(() => { appel<Reponse>(`/api/cac/dossiers/${id}`).then(setD).catch((e) => toast.error(e.message)); }, [id]);
  useEffect(() => { charger(); }, [charger]);

  const enregistrer = useCallback(async (section: CleSection, valeur: ValeurSection) => {
    try { await appel(`/api/cac/dossiers/${id}`, { method: "PUT", body: JSON.stringify({ section, valeur }) }); toast.success("Section enregistrée."); charger(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); throw e; }
  }, [id, charger]);
  const statut = async (s: string) => {
    try { await appel(`/api/cac/dossiers/${id}`, { method: "PUT", body: JSON.stringify({ statut: s }) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  const constatsParSection = useMemo(() => new Map((d?.evaluation.parSection ?? []).map((x) => [x.cle, x.constats])), [d]);
  if (!d) return <div className="p-6"><LoadingState label="Chargement du dossier…" /></div>;
  const sections = d.dossier.sections ?? {};
  const verrou = d.dossier.statut === "TERMINE";
  const cfg = SECTIONS.find((s) => s.cle === onglet);
  const propositions = onglet === "CONTINUITE" ? d.propositions.indicateursContinuite : onglet === "ANALYTIQUES" ? d.propositions.postesAnalytiques : undefined;
  const auj = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/cac/dossiers" className="text-xs text-muted-foreground hover:underline">← Dossiers annuels</Link>
          <h1 className="text-2xl font-bold">{d.client} — exercice {d.dossier.exercice}</h1>
          <p className="text-sm text-muted-foreground">{d.forme ?? "Forme non renseignée"} · {d.evaluation.commencees} / {d.evaluation.total} sections commencées · {d.evaluation.bloquants} point(s) bloquant(s)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pastille ton={d.dossier.statut === "TERMINE" ? "vert" : d.dossier.statut === "REVUE" ? "bleu" : "ambre"}>{d.dossier.statut === "TERMINE" ? "Terminé" : d.dossier.statut === "REVUE" ? "En revue" : "En cours"}</Pastille>
          {d.dossier.statut === "EN_COURS" && <button type="button" className="rounded-lg border border-border px-3 py-1.5 text-sm" onClick={() => statut("REVUE")}>Passer en revue</button>}
          {d.dossier.statut !== "TERMINE" && <button type="button" className="apix-btn text-sm" disabled={d.evaluation.bloquants > 0} title={d.evaluation.bloquants ? "Levez d'abord les points bloquants" : ""} onClick={() => statut("TERMINE")}>Clore le dossier</button>}
          {verrou && <button type="button" className="rounded-lg border border-border px-3 py-1.5 text-sm" onClick={() => statut("EN_COURS")}>Rouvrir</button>}
        </div>
      </div>
      <p className={`mb-4 rounded-lg p-3 text-xs ${d.normesRevisees ? "bg-sky-50 text-sky-900 dark:bg-sky-900/20 dark:text-sky-100" : "bg-muted/60 text-muted-foreground"}`}>
        {d.normesRevisees
          ? `Exercice ouvert le ${dateFr(d.debutExercice)} : ISA 570 (révisée 2024) et ISA 240 (révisée) s'appliquent (périodes ouvertes à compter du 15 décembre 2026, IAASB), sous réserve de leur reprise par l'ordre du pays.`
          : `Exercice ouvert le ${dateFr(d.debutExercice)}, avant le 15 décembre 2026 : les versions révisées d'ISA 570 et d'ISA 240 ne s'imposent pas encore ; leur application anticipée est permise.`}
      </p>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="space-y-1 text-sm" aria-label="Sections du dossier">
          {[["SYNTHESE", "Synthèse et calendrier"] as const, ...SECTIONS.map((s) => [s.cle, s.titre] as const), ["LETTRES", "Lettres générées"] as const].map(([k, l]) => {
            const c = k !== "SYNTHESE" && k !== "LETTRES" ? constatsParSection.get(k as CleSection) ?? [] : [];
            const b = c.filter((x) => x.gravite === "BLOQUANT").length;
            return <button key={k} type="button" onClick={() => setOnglet(k)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left ${onglet === k ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted"}`}><span className="min-w-0">{l}</span>{b > 0 && <span className="shrink-0 rounded-full bg-rose-600 px-1.5 text-xs text-white">{b}</span>}</button>;
          })}
        </nav>
        <main className="min-w-0">
          {onglet === "SYNTHESE" && (
            <div className="space-y-4">
              <div className="apix-card p-5">
                <p className="mb-3 text-sm font-semibold">{d.evaluation.pretPourRapport ? "Prêt pour le rapport" : "Avant la date du rapport"}</p>
                {d.evaluation.croises.length > 0 && <div className="mb-3"><ListeConstats constats={d.evaluation.croises} /></div>}
                <ul className="space-y-3">{d.evaluation.parSection.map((s) => (
                  <li key={s.cle}><button type="button" className="text-sm font-medium hover:underline" onClick={() => setOnglet(s.cle)}>{s.titre}</button><div className="mt-1 pl-1"><ListeConstats constats={s.constats.filter((c) => c.gravite !== "INFO" || s.cle === "CONTINUITE")} /></div></li>
                ))}</ul>
              </div>
              <div className="apix-card p-5">
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><CalendarClock className="h-4 w-4" /> Calendrier légal de l&apos;exercice</p>
                <ul className="space-y-2 text-sm">{d.calendrier.map((c) => <li key={c.cle} className="flex flex-wrap justify-between gap-2"><span>{c.libelle}</span><span className={`tabular-nums ${c.date < auj ? "text-muted-foreground" : "font-semibold"}`}>{dateFr(c.date)}</span></li>)}</ul>
                <p className="mt-3 text-xs text-muted-foreground">Dates calculées à partir de la clôture du mandat ; la date réelle de l&apos;assemblée peut être antérieure.</p>
              </div>
            </div>
          )}
          {cfg && (
            <div className="space-y-4">
              <div className="apix-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{cfg.norme}</p>
                <h2 className="text-lg font-semibold">{cfg.titre}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{cfg.description}</p>
                {(propositions?.length ?? 0) > 0 && <p className="mt-2 text-xs text-sky-700 dark:text-sky-300">{propositions!.length} proposition(s) tirée(s) de la balance de l&apos;exercice : bouton « Reprendre depuis la balance ».</p>}
                {(onglet === "CONTINUITE" || onglet === "ANALYTIQUES") && !d.propositions.balance && <p className="mt-2 text-xs text-muted-foreground">Pas d&apos;écritures validées pour cet exercice dans Cabinet 360 : saisie manuelle.</p>}
                {onglet === "FRAUDE" && <Link href="/audit/forensique-jet" className="mt-2 inline-block text-xs font-semibold text-primary underline">Ouvrir le criblage des écritures</Link>}
                {onglet === "PARTIES_LIEES" && <Link href="/audit/conventions-reglementees" className="mt-2 inline-block text-xs font-semibold text-primary underline">Ouvrir les conventions réglementées</Link>}
                {onglet === "CONTINUITE" && <Link href="/cac/alerte" className="ml-3 mt-2 inline-block text-xs font-semibold text-primary underline">Procédure d&apos;alerte</Link>}
                <div className="mt-3 border-t border-border pt-3"><ListeConstats constats={constatsParSection.get(cfg.cle) ?? []} /></div>
              </div>
              <div className="apix-card p-5"><EditeurSection key={cfg.cle} config={cfg} valeur={sections[cfg.cle]} onSave={(v) => enregistrer(cfg.cle, v)} propositions={propositions} verrou={verrou} /></div>
            </div>
          )}
          {onglet === "LETTRES" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Textes générés à partir des sections « Déclarations écrites » et « Lettre de recommandations ». Relisez-les et adaptez-les avant envoi.</p>
              <Lettre titre="Lettre d'affirmation (ISA 580)" texte={d.lettres.affirmation} />
              <Lettre titre="Lettre de recommandations (ISA 265)" texte={d.lettres.recommandations} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
