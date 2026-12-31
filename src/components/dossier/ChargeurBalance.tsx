"use client";

import { useEffect, useState } from "react";
import { Database } from "lucide-react";
import { appel, champ, type ClientCourt } from "@/components/financement/ui";
import { toast } from "@/lib/toast";
import type { LigneSolde } from "@/lib/compta/balance-dossier";

export type BalanceChargee = { clientId: string; raisonSociale: string; periode: string; source: string; lignes: LigneSolde[] };
const SOURCE: Record<string, string> = { BALANCE_IMPORTEE: "balance importée", JOURNAL_COMPTABLE: "écritures validées", JOURNAL: "écritures déversées" };

/**
 * Bandeau commun aux écrans d'analyse qui tournaient sur un jeu d'exemple : tant qu'aucun dossier n'est chargé,
 * il annonce clairement l'exemple ; une fois un dossier choisi, l'écran travaille sur ses soldes réels.
 */
export function ChargeurBalance({ onCharge, actif }: { onCharge: (b: BalanceChargee) => void; actif: BalanceChargee | null }) {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  const [periode, setPeriode] = useState(`${new Date().getFullYear() - 1}-12`);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { appel<{ clients: ClientCourt[] }>("/api/comptabilite/balance-dossier").then((r) => setClients(r.clients)).catch(() => {}); }, []);

  async function charger() {
    setOccupe(true);
    try {
      const r = await appel<Omit<BalanceChargee, "clientId">>(`/api/comptabilite/balance-dossier?clientId=${clientId}&periode=${periode}`);
      if (!r.lignes.length) { toast.error(`Aucune écriture ni balance pour ce dossier à fin ${periode}.`); return; }
      onCharge({ ...r, clientId });
      toast.success(`${r.lignes.length} comptes chargés (${SOURCE[r.source] ?? r.source}).`);
    } catch (e) { toast.error((e as Error).message); } finally { setOccupe(false); }
  }

  return (
    <div className={`mb-4 flex flex-wrap items-end gap-3 rounded-xl border p-3 text-sm ${actif ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100" : "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-100"}`}>
      <p className="flex min-w-60 flex-1 items-center gap-2">
        <Database className="h-4 w-4 shrink-0" />
        {actif ? <span>Dossier réel : <b>{actif.raisonSociale}</b>, soldes à fin {actif.periode} ({SOURCE[actif.source] ?? actif.source}).</span>
          : <span><b>Exemple fictif affiché.</b> Choisissez un dossier pour travailler sur ses soldes réels.</span>}
      </p>
      <select aria-label="Dossier" className={`${champ} mt-0 w-56`} value={clientId} onChange={(e) => setClientId(e.target.value)}>
        <option value="">Choisir un dossier…</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
      </select>
      <input aria-label="Fin de période" type="month" className={`${champ} mt-0 w-40`} value={periode} onChange={(e) => setPeriode(e.target.value)} />
      <button type="button" disabled={!clientId || occupe} onClick={() => void charger()} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50">Charger</button>
    </div>
  );
}

/** Bandeau simple pour un écran de simulation qui ne peut pas (encore) lire un dossier. */
export function BandeauExemple({ texte, lien }: { texte: string; lien?: { href: string; libelle: string } }) {
  return (
    <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
      <b>Simulation sur un exemple fictif.</b> {texte}{lien && <> <a className="font-semibold underline" href={lien.href}>{lien.libelle}</a></>}
    </div>
  );
}
