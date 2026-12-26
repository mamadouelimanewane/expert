"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { appel, bouton, champ, EnteteRH, fcfa, Message } from "@/components/rh/ui";

type Ligne = { compte: string; libelle: string; debit: number; credit: number };
type Periode = { id: string; periodName: string; status: string; bulletins: number; proposition: { lignes: Ligne[]; totaux: Record<string, number>; avertissements: string[] }; ecriture: { id: string; statut: string } | null };
type Donnees = { dossier: { id: string; companyName: string | null; country: string } | null; periodes: Periode[] };
const STATUTS: Record<string, string> = { DRAFT: "Brouillon", VALIDATED: "Validée", PAID: "Payée" };

export default function PaieCabinetPage() {
  const [d, setD] = useState<Donnees | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const charger = async () => { const r = await appel<Donnees>("/api/rh/ecritures-paie"); if (r.ok) setD(r.data); else setMsg({ t: r.data.error ?? "Chargement impossible.", type: "erreur" }); };
  useEffect(() => { void charger(); }, []);
  const passer = async (periodId: string) => {
    const r = await appel("/api/rh/ecritures-paie", "POST", { periodId, date });
    setMsg(r.ok ? { t: "Écriture passée en brouillon dans la comptabilité du dossier interne : à contrôler puis valider.", type: "ok" } : { t: r.data.error ?? "Comptabilisation impossible.", type: "erreur" });
    void charger();
  };
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <EnteteRH titre="Paie du cabinet" sousTitre="La paie du personnel se fait dans le module Paie, sur le dossier interne ; ici, sa comptabilisation." />
      {msg && <Message texte={msg.t} type={msg.type} />}
      {d && !d.dossier && <Message texte="Créez d'abord le dossier interne depuis l'onglet Personnel." />}
      {d?.dossier && <>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/payroll?clientId=${d.dossier.id}`} className={bouton}>Calculer la paie du mois</Link>
          <Link href={`/payroll/comptabilite?clientId=${d.dossier.id}`} className="rounded-xl border border-border px-4 py-2 text-sm font-bold">Paie → comptabilité (règlements, reversements, réglages)</Link>
          <label className="text-xs font-semibold text-muted-foreground">Date des écritures<input type="date" className={`${champ} ml-2 inline w-44`} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <span className="text-xs text-muted-foreground">Moteur de paie : {d.dossier.country === "CI" ? "Côte d'Ivoire" : d.dossier.country === "SN" ? "Sénégal" : d.dossier.country}</span>
        </div>
        {!d.periodes.length ? <p className="text-sm text-muted-foreground">Aucune période de paie dans le dossier interne.</p> : (
          <div className="space-y-2">{d.periodes.map((p) => (
            <div key={p.id} className="rounded-2xl border border-border bg-card">
              <button className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left" onClick={() => setOuverte(ouverte === p.id ? null : p.id)}>
                <span className="font-semibold">{p.periodName} <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">{STATUTS[p.status] ?? p.status}</span></span>
                <span className="text-sm text-muted-foreground">{p.bulletins} bulletin(s) · brut {fcfa(p.proposition.totaux.brut)} · {p.ecriture ? `écriture ${p.ecriture.statut === "VALIDEE" ? "validée" : "en brouillon"}` : "non comptabilisée"}</span>
              </button>
              {ouverte === p.id && (
                <div className="border-t border-border p-4">
                  <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Compte</th><th>Libellé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th></tr></thead>
                    <tbody>{p.proposition.lignes.map((l, i) => <tr key={i} className="border-t border-border"><td className="py-1 font-mono">{l.compte}</td><td>{l.libelle}</td><td className="text-right tabular-nums">{l.debit ? fcfa(l.debit) : ""}</td><td className="text-right tabular-nums">{l.credit ? fcfa(l.credit) : ""}</td></tr>)}</tbody>
                  </table>
                  {p.proposition.avertissements.map((a) => <p key={a} className="mt-2 text-xs text-amber-700">{a}</p>)}
                  {!p.ecriture && <button className={`${bouton} mt-3`} disabled={p.status === "DRAFT"} onClick={() => void passer(p.id)}>{p.status === "DRAFT" ? "Validez d'abord la paie" : "Passer l'écriture (brouillon)"}</button>}
                </div>
              )}
            </div>
          ))}</div>
        )}
      </>}
    </main>
  );
}
