"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookMarked, Bot, CalendarCheck, CalendarClock, FileCheck2, FileSignature, Layers, LineChart, ListChecks, Loader2, Radar, Route, Settings2, ShieldAlert, Sparkles, Wand2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// Équipe d'agents : tous les agents du cabinet au même endroit, la santé de
// chaque dossier, et ce que les agents ont fait récemment. Les agents
// proposent ; un collaborateur valide toujours.
// ─────────────────────────────────────────────────────────────────────────────

type Dossier = { clientId: string; nom: string; secteur: string | null; derniereEcriture: string | null; note: number; etat: "A_JOUR" | "A_SURVEILLER" | "EN_RETARD"; points: string[] };
type Sante = { dossiers: Dossier[]; synthese: { total: number; aJour: number; aSurveiller: number; enRetard: number; ecrituresEnAttente: number } };
type Run = { id: string; type: string; periode: string | null; createdAt: string; resultat: { client?: string; agent?: string } };

const AGENTS = [
  { titre: "Agent analyste", texte: "Chiffres du mois, points d'attention et note rédigée, chaque chiffre vérifié dans les écritures.", href: "/agents/analyste", icone: LineChart, auto: "Planifiable chaque semaine ou chaque mois" },
  { titre: "Agent planificateur", texte: "Trois scénarios de trésorerie sur six mois et les actions à proposer au dirigeant.", href: "/agents/planificateur", icone: Route },
  { titre: "Agent de paramétrage", texte: "Comptes manquants au plan et règles d'imputation apprises : vous cochez, il applique.", href: "/agents/parametrage", icone: Settings2 },
  { titre: "Missions planifiées", texte: "Confiez un travail récurrent à un agent : le rapport arrive dans la boîte de réception.", href: "/agents/missions", icone: CalendarClock, auto: "Chaque lundi ou le 2 du mois" },
  { titre: "Connaissances du cabinet", texte: "Procédures, modèles, barèmes et vocabulaire que les agents respectent.", href: "/agents/connaissances", icone: BookMarked },
  { titre: "Agent de clôture mensuelle", texte: "Ce qui bloque, les écritures de fin de mois, les écarts à expliquer.", href: "/comptabilite/agent-cloture", icone: CalendarCheck, auto: "Chaque mois, sur tous les dossiers" },
  { titre: "Demandes et relances", texte: "Liste de demandes vivante, contrôle des réponses du client, relances automatiques.", href: "/demandes", icone: ListChecks, auto: "Tous les jours" },
  { titre: "Agent de pointage", texte: "Rapproche un échantillon d'écritures des pièces lues, et réclame ce qui manque.", href: "/agents/pointage", icone: FileCheck2 },
  { titre: "Score de risque des écritures", texte: "Note 100 % des écritures et montre où se concentre le risque.", href: "/audit/score-risque", icone: Radar },
  { titre: "Agent risques d'audit", texte: "Suggère les risques par assertion et les procédures en réponse, preuves chiffrées à l'appui.", href: "/agents/risques", icone: ShieldAlert },
  { titre: "Audit de groupe (ISA 600)", texte: "Composantes significatives, seuils et instructions aux auditeurs.", href: "/audit/groupe", icone: Layers },
  { titre: "Propositions et facturation", texte: "Proposition en ligne, lettre de mission signée, factures récurrentes, conseil tarifaire.", href: "/commercial/propositions-en-ligne", icone: FileSignature, auto: "Factures préparées chaque jour d'échéance" },
  { titre: "Collègue IA", texte: "Connaît vos dossiers ; prépare vos rendez-vous et vos priorités.", href: "/collegue-ia", icone: Sparkles },
  { titre: "Vos agents personnalisés", texte: "Écrivez un agent en langage courant, lancez-le sur un dossier ou tout le portefeuille.", href: "/agents/personnalises", icone: Wand2, auto: "Manuel ou mensuel" },
];
const ETATS = { A_JOUR: ["À jour", "bg-emerald-100 text-[#065F46]"], A_SURVEILLER: ["À surveiller", "bg-amber-100 text-[#92400E]"], EN_RETARD: ["En retard", "bg-red-100 text-[#991B1B]"] } as const;
const NOMS_RUNS: Record<string, string> = { CLOTURE_MENSUELLE: "Clôture mensuelle", POINTAGE: "Pointage", RISQUES_AUDIT: "Risques d'audit" };
const moisPrecedent = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export default function AgentsPage() {
  const [sante, setSante] = useState<Sante | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [filtre, setFiltre] = useState<string>("");
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(() => {
    fetch("/api/agents/portefeuille").then((r) => r.json()).then((d) => { if (d.dossiers) setSante(d); }).catch(() => {});
    fetch("/api/agents/historique").then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const clotureTous = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/portefeuille", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ periode: moisPrecedent() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success(`Clôture ${moisPrecedent()} passée sur ${d.traites} dossier(s)`);
      charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  const dossiers = (sante?.dossiers ?? []).filter((d) => !filtre || d.etat === filtre);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Bot className="h-6 w-6" /> Équipe d&apos;agents</h1>
        <p className="page-subtitle">Vos agents travaillent sur tous les dossiers : ils contrôlent, préparent et relancent. Ils proposent ; un collaborateur valide toujours.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {AGENTS.map((a) => (
          <Link key={a.href} href={a.href} className="apix-card block p-4 transition hover:shadow-md">
            <a.icone className="h-5 w-5 text-primary" />
            <p className="mt-2 font-semibold">{a.titre}</p>
            <p className="mt-1 text-xs text-muted-foreground">{a.texte}</p>
            {a.auto && <p className="mt-2 text-[11px] font-semibold text-emerald-600">Automatique : {a.auto}</p>}
          </Link>
        ))}
      </div>

      <div className="apix-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Santé du portefeuille</h2>
            <p className="text-xs text-muted-foreground">Chaque dossier noté sur sa tenue : déclarations, écritures à valider, compte d&apos;attente, pièces, demandes, honoraires.</p>
          </div>
          <button onClick={clotureTous} disabled={occupe} className="apix-btn-primary flex items-center gap-2 text-sm">{occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4" />}Clôture {moisPrecedent()} sur tous les dossiers</button>
        </div>
        {sante && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {([["", `Tous (${sante.synthese.total})`], ["EN_RETARD", `En retard (${sante.synthese.enRetard})`], ["A_SURVEILLER", `À surveiller (${sante.synthese.aSurveiller})`], ["A_JOUR", `À jour (${sante.synthese.aJour})`]] as const).map(([id, l]) => (
              <button key={id} onClick={() => setFiltre(id)} className={cn("rounded-full border px-3 py-1", filtre === id && "bg-primary text-primary-foreground")}>{l}</button>
            ))}
            <span className="ml-auto self-center text-xs text-muted-foreground">{sante.synthese.ecrituresEnAttente} écriture(s) à valider au total</span>
          </div>
        )}
        {!sante ? <Loader2 className="mt-4 h-5 w-5 animate-spin" /> : (
          <table className="mt-3 w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th>Dossier</th><th className="text-right">Note</th><th>État</th><th>Ce qui bloque</th><th>Dernière écriture</th></tr></thead>
            <tbody>
              {dossiers.map((d) => {
                const [lib, cls] = ETATS[d.etat];
                return (
                  <tr key={d.clientId} className="border-t align-top">
                    <td className="py-2"><Link href={`/clients/${d.clientId}`} className="font-medium hover:underline">{d.nom}</Link>{d.secteur && <div className="text-xs text-muted-foreground">{d.secteur}</div>}</td>
                    <td className="py-2 text-right font-bold tabular-nums">{d.note}</td>
                    <td className="py-2"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span></td>
                    <td className="py-2 text-xs">{d.points.join(" · ") || "—"}</td>
                    <td className="py-2 text-xs text-muted-foreground">{d.derniereEcriture ?? "aucune"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="apix-card p-5">
        <h2 className="text-lg font-semibold">Ce que les agents ont fait</h2>
        {runs.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Aucun passage pour l&apos;instant.</p> : (
          <ul className="mt-2 divide-y text-sm">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><b>{NOMS_RUNS[r.type] ?? (r.type.startsWith("PERSO:") ? `Agent « ${r.resultat?.agent ?? "personnalisé"} »` : r.type)}</b>{r.resultat?.client ? ` — ${r.resultat.client}` : ""}{r.periode ? ` (${r.periode})` : ""}</span>
                <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString("fr-FR")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
