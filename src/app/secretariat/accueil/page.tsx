"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Copy } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Vide } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Etape = { cle: string; titre: string; aide: string; lien?: string; faite: boolean; faitLe: string | null; constatee: boolean; auto?: string };
type Parcours = { id: string; client: string; clientId: string; statut: string; creeLe: string; etapes: Etape[]; faites: number; total: number; pct: number; bienvenue: string };
type Reponse = { parcours: Parcours[]; nouveaux: { id: string; nom: string; creeLe: string }[] };

export default function AccueilPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/secretariat/accueil").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);
  const demarrer = async (clientId: string) => { try { await appel("/api/secretariat/accueil", { method: "POST", body: JSON.stringify({ clientId }) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const cocher = async (id: string, etape: string, fait: boolean) => { try { await appel(`/api/secretariat/accueil/${id}`, { method: "PUT", body: JSON.stringify({ etape, fait }) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const enCours = d.parcours.filter((p) => p.statut !== "TERMINE"), termines = d.parcours.filter((p) => p.statut === "TERMINE");
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Accueil des nouveaux clients" description="Un parcours unique pour chaque nouveau client : fiche complète, vigilance anti-blanchiment, lettre de mission signée, mandats, pièces de départ, portail, forfait et message de bienvenue. Les étapes visibles dans Cabinet 360 se cochent seules ; les autres se cochent à la main." />
      {d.nouveaux.length > 0 && (
        <div className="apix-card mb-6 p-4">
          <p className="mb-2 text-sm font-medium">Nouveaux clients sans parcours d&apos;accueil</p>
          <div className="flex flex-wrap gap-2">{d.nouveaux.map((c) => <button key={c.id} onClick={() => demarrer(c.id)} className="apix-btn-secondary rounded-lg px-3 py-1.5 text-sm">{c.nom} <span className="text-xs text-muted-foreground">({dateFr(c.creeLe)})</span> — démarrer</button>)}</div>
        </div>
      )}
      {enCours.length === 0 && <Vide>Aucun parcours en cours.</Vide>}
      <div className="grid gap-4 lg:grid-cols-2">
        {enCours.map((p) => (
          <div key={p.id} className="apix-card p-4">
            <div className="mb-3 flex items-center justify-between"><p className="font-semibold">{p.client}</p><Pastille ton={p.pct >= 75 ? "vert" : p.pct >= 40 ? "ambre" : "gris"}>{p.faites}/{p.total}</Pastille></div>
            <div className="mb-3 h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-primary" style={{ width: `${p.pct}%` }} /></div>
            <ul className="space-y-2">
              {p.etapes.map((e) => (
                <li key={e.cle} className="flex items-start gap-2 text-sm">
                  <button disabled={e.constatee} onClick={() => cocher(p.id, e.cle, !e.faite)} aria-label={e.faite ? "Décocher" : "Cocher"} className="mt-0.5">{e.faite ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-muted-foreground" />}</button>
                  <span className="min-w-0 flex-1"><span className={e.faite ? "text-muted-foreground line-through" : "font-medium"}>{e.titre}</span>{e.constatee && <span className="ml-1 text-xs text-emerald-700 dark:text-emerald-300">constaté</span>}<span className="block text-xs text-muted-foreground">{e.aide}</span></span>
                  {e.lien && !e.faite && <Link href={e.lien} className="shrink-0 text-xs text-primary hover:underline">Ouvrir</Link>}
                  {e.cle === "BIENVENUE" && !e.faite && <button onClick={() => copier(p.bienvenue, "Message de bienvenue copié.")} className="shrink-0 text-xs text-primary"><Copy className="inline h-3 w-3" /> Message</button>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {termines.length > 0 && <p className="mt-6 text-sm text-muted-foreground">Parcours terminés : {termines.map((p) => p.client).join(", ")}.</p>}
    </div>
  );
}
