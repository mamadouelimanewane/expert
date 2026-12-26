"use client";

import { useCallback, useEffect, useState } from "react";
import { ReglagesAgents } from "@/components/agents/ReglagesAgents";
import { BrainCircuit, Loader2, CheckCircle2, ShoppingCart, ShieldCheck } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ReglesCabinet } from "@/components/ia/ReglesCabinet";

// ─────────────────────────────────────────────────────────────────────────────
// Intelligence artificielle : niveau choisi par le cabinet, crédits du mois,
// consommation par fonction et packs. Le fournisseur et les clés restent
// réglés côté serveur (variables d'environnement), jamais depuis le navigateur.
// ─────────────────────────────────────────────────────────────────────────────

type Niveau = "economique" | "equilibre" | "premium";
type Donnees = {
  etat: { formule: string; collaborateurs: number; inclus: number; consommesInclus: number; bonus: number; solde: number; quotasActifs: boolean; niveau: Niveau; secoursAutorise: boolean; iaDesactivee?: boolean };
  moteur: { provider: string | null; model: string | null; configured: boolean };
  niveaux: { id: Niveau; nom: string; description: string }[];
  packs: { id: string; nom: string; credits: number; prix: number }[];
  hypotheses: { tauxUsdXof: number; marge: number };
  parFonction: { fonction: string; appels: number; credits: number; coutUsd: number }[];
  derniers: { fonction: string; modele: string; niveau: string; jetonsEntree: number; jetonsSortie: number; credits: number; createdAt: string }[];
  recharges: { id: string; packId: string; credits: number; montantXof: number; statut: string; reference: string | null; createdAt: string }[];
  peutConfirmer: boolean;
};

const n = (v: number) => Math.round(v).toLocaleString("fr-FR");

const LIBELLES: Record<string, string> = {
  "agent-analyste": "Agent analyste", "agent-analyste-superviseur": "Agent analyste (vérification)", "agent-planificateur": "Agent planificateur", "agent-aide": "Assistant d'aide",
  "lecture-piece": "Lecture de pièces (photo, PDF)",
  "lecture-balance": "Lecture de balances scannées",
  "revue-analytique": "Revue analytique de balance",
  "imputation-suggestion": "Suggestions d'imputation",
  "messagerie-resume": "Résumé de conversation",
  "messagerie-reponse": "Brouillon de réponse",
  "messagerie-tache": "Création de tâche",
  "ao-lecture-avis": "Lecture d'avis d'appel d'offres",
  "ao-redaction-offre": "Rédaction d'offre technique",
  assistant: "Assistant et autres fonctions",
};

export default function ParametresIA() {
  const [d, setD] = useState<Donnees | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  const charger = useCallback(() => { fetch("/api/ia/consommation").then((r) => r.json()).then((j) => { if (j.etat) setD(j); else toast.error(j.error || "Lecture impossible"); }).catch(() => {}); }, []);
  useEffect(() => { charger(); }, [charger]);

  const envoyer = async (methode: "PUT" | "POST", corps: object, cle: string, ok: string) => {
    setOccupe(cle);
    try {
      const r = await fetch("/api/ia/consommation", { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Action impossible"); return; }
      toast.success(ok);
      charger();
    } finally { setOccupe(null); }
  };

  if (!d) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>;
  const e = d.etat;
  const total = e.inclus + e.bonus;
  const pctUtilise = total > 0 ? Math.min(100, Math.round(((total - Math.max(0, e.solde)) / total) * 100)) : 0;

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-start gap-3">
        <BrainCircuit className="h-7 w-7 text-primary mt-1" />
        <div>
          <h2 className="page-title">Intelligence artificielle</h2>
          <p className="page-subtitle">Le niveau d&apos;IA de votre cabinet, vos crédits du mois et ce qui les consomme.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="apix-card p-4 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <div className="text-[11px] font-bold uppercase text-muted-foreground">Crédits disponibles</div>
            <div className="text-[11px] text-muted-foreground">1 crédit = 1 FCFA</div>
          </div>
          <div className={cn("mt-1 text-2xl font-bold tabular-nums", e.solde <= 0 ? "text-[#B91C1C]" : "")}>{n(Math.max(0, e.solde))}</div>
          <div className="mt-3 h-2 rounded-full bg-muted"><div className={cn("h-2 rounded-full", pctUtilise > 85 ? "bg-[#B91C1C]" : "bg-primary")} style={{ width: `${pctUtilise}%` }} /></div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>Inclus ce mois (formule {e.formule}, {e.collaborateurs} collaborateur{e.collaborateurs > 1 ? "s" : ""}) : <b className="text-foreground">{n(e.inclus)}</b></span>
            <span>Consommés : <b className="text-foreground">{n(e.consommesInclus)}</b></span>
            <span>Packs restants : <b className="text-foreground">{n(e.bonus)}</b></span>
          </div>
          {!e.quotasActifs && <p className="mt-3 text-xs text-[#B45309]">Phase de test : la consommation est mesurée mais rien n&apos;est bloqué quand les crédits sont épuisés.</p>}
        </div>
        <div className="apix-card p-4">
          <div className="text-[11px] font-bold uppercase text-muted-foreground">Moteur</div>
          <div className="mt-1 text-sm font-bold">{d.moteur.configured ? (d.moteur.provider === "anthropic" ? "Claude (Anthropic)" : "DeepSeek") : "Non configuré"}</div>
          <p className="mt-2 text-xs text-muted-foreground leading-relaxed">Si Claude est indisponible, DeepSeek peut prendre le relais pour le texte. Les noms des tiers sont alors masqués avant l&apos;envoi.</p>
          <label className="mt-3 flex items-start gap-2 text-xs">
            <input type="checkbox" checked={e.secoursAutorise} disabled={occupe === "secours"} onChange={(ev) => envoyer("PUT", { secoursAutorise: ev.target.checked }, "secours", ev.target.checked ? "IA de secours autorisée" : "IA de secours désactivée")} className="mt-0.5" />
            <span>Autoriser l&apos;IA de secours (DeepSeek). Décochez pour que les données de vos clients ne soient jamais traitées par ce fournisseur.</span>
          </label>
          <label className="mt-3 flex items-start gap-2 text-xs">
            <input type="checkbox" checked={!!e.iaDesactivee} disabled={occupe === "coupure"} onChange={(ev) => envoyer("PUT", { iaDesactivee: ev.target.checked }, "coupure", ev.target.checked ? "IA désactivée pour le cabinet" : "IA réactivée")} className="mt-0.5" />
            <span><b>Désactiver toute l&apos;IA pour le cabinet.</b> Aucune donnée n&apos;est alors envoyée à un moteur d&apos;IA ; les fonctions d&apos;IA affichent un message au lieu de répondre.</span>
          </label>
        </div>
      </div>

      <div className="apix-card p-4">
        <div className="text-sm font-bold">Niveau d&apos;IA pour les tâches exigeantes</div>
        <p className="text-xs text-muted-foreground">Les tâches simples (classer, résumer) partent toujours sur le modèle économique. Ce choix vaut pour la rédaction, la revue et le conseil.</p>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          {d.niveaux.map((nv) => (
            <button key={nv.id} disabled={occupe === "niveau"} onClick={() => envoyer("PUT", { niveau: nv.id }, "niveau", `Niveau ${nv.nom} activé`)}
              className={cn("rounded-lg border p-3 text-left transition-colors", e.niveau === nv.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50")}>
              <div className="flex items-center justify-between"><span className="font-bold text-sm">{nv.nom}</span>{e.niveau === nv.id && <CheckCircle2 className="h-4 w-4 text-primary" />}</div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{nv.description}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="apix-card p-4">
          <div className="text-sm font-bold">Consommation du mois</div>
          {d.parFonction.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Aucun appel à l&apos;IA ce mois-ci.</p> : (
            <table className="mt-2 w-full text-xs">
              <thead><tr className="text-muted-foreground text-left"><th className="py-1 font-medium">Fonction</th><th className="py-1 font-medium text-right">Appels</th><th className="py-1 font-medium text-right">Crédits</th></tr></thead>
              <tbody>{d.parFonction.map((f) => <tr key={f.fonction} className="border-t border-border"><td className="py-1.5">{LIBELLES[f.fonction] ?? f.fonction}</td><td className="py-1.5 text-right tabular-nums">{f.appels}</td><td className="py-1.5 text-right tabular-nums font-bold">{n(f.credits)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
        <div className="apix-card p-4">
          <div className="text-sm font-bold">Acheter des crédits</div>
          <p className="text-xs text-muted-foreground">Les crédits achetés ne périment pas et servent une fois les crédits inclus du mois épuisés.</p>
          <div className="mt-3 space-y-2">
            {d.packs.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div><div className="text-sm font-bold">{n(p.credits)} crédits</div><div className="text-xs text-muted-foreground">{n(p.prix)} FCFA HT{p.credits > p.prix ? ` · ${Math.round((p.credits / p.prix - 1) * 100)} % offerts` : ""}</div></div>
                <button disabled={occupe === p.id} onClick={() => envoyer("POST", { action: "demander", packId: p.id }, p.id, "Demande enregistrée : nous vous envoyons le lien de paiement Wave ou Orange Money.")} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">
                  {occupe === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}Commander
                </button>
              </div>
            ))}
          </div>
          {d.recharges.length > 0 && (
            <div className="mt-4">
              <div className="text-[11px] font-bold uppercase text-muted-foreground">Commandes</div>
              {d.recharges.map((r) => (
                <div key={r.id} className="mt-1 flex items-center justify-between text-xs">
                  <span>{new Date(r.createdAt).toLocaleDateString("fr-FR")} · {n(r.credits)} crédits · {n(r.montantXof)} FCFA</span>
                  <span className="flex items-center gap-2">
                    <span className={cn("font-bold", r.statut === "PAYEE" ? "text-[#047857]" : r.statut === "ANNULEE" ? "text-muted-foreground" : "text-[#B45309]")}>{r.statut === "PAYEE" ? "Payée" : r.statut === "ANNULEE" ? "Annulée" : "En attente de paiement"}</span>
                    {d.peutConfirmer && r.statut === "DEMANDEE" && (
                      <button className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5" onClick={() => { const ref = prompt("Référence du paiement reçu (Wave, Orange Money, virement) :"); if (ref) envoyer("POST", { action: "confirmer", rechargeId: r.id, reference: ref }, r.id, "Crédits versés"); }}>
                        <ShieldCheck className="h-3 w-3" />Confirmer le paiement
                      </button>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {d.derniers.length > 0 && (
        <div className="apix-card p-4 overflow-x-auto">
          <div className="text-sm font-bold">Derniers appels</div>
          <table className="mt-2 w-full text-xs">
            <thead><tr className="text-muted-foreground text-left"><th className="py-1 font-medium">Date</th><th className="py-1 font-medium">Fonction</th><th className="py-1 font-medium">Modèle</th><th className="py-1 font-medium text-right">Jetons</th><th className="py-1 font-medium text-right">Crédits</th></tr></thead>
            <tbody>{d.derniers.map((u, i) => <tr key={i} className="border-t border-border"><td className="py-1.5 whitespace-nowrap">{new Date(u.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td><td className="py-1.5">{LIBELLES[u.fonction] ?? u.fonction}</td><td className="py-1.5 text-muted-foreground">{u.modele}</td><td className="py-1.5 text-right tabular-nums">{n(u.jetonsEntree + u.jetonsSortie)}</td><td className="py-1.5 text-right tabular-nums font-bold">{n(u.credits)}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      <ReglesCabinet />

      <ReglagesAgents />

      {d.peutConfirmer && <p className="text-[11px] text-muted-foreground">Visible des opérateurs seulement — calcul des crédits : coût réel facturé par le fournisseur × {d.hypotheses.tauxUsdXof} FCFA par dollar × {d.hypotheses.marge}.</p>}
    </div>
  );
}
