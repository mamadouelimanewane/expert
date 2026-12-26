"use client";

import { useEffect, useState } from "react";

type D = { code: string; lien: string; filleuls: { statut: string; createdAt: string; acquisLe: string | null; recompenseLe: string | null }[] };
const STATUT: Record<string, string> = { EN_ATTENTE: "essai en cours", ACQUIS: "abonné : mois offert en préparation", RECOMPENSE: "mois offert accordé", REFUSE: "non retenu" };

/** Code de parrainage du cabinet : un cabinet parrainé qui s'abonne fait gagner un mois offert. */
export function ParrainageCabinet() {
  const [d, setD] = useState<D | null>(null);
  const [copie, setCopie] = useState(false);
  useEffect(() => { fetch("/api/saas/parrainage").then(async (r) => { if (r.ok) setD(await r.json()); }).catch(() => undefined); }, []);
  if (!d) return null;
  return (
    <div className="rounded-2xl border border-[#dce4de] bg-white p-5 shadow-sm space-y-2 text-sm">
      <h3 className="text-lg font-bold">Parrainez un confrère</h3>
      <p>Partagez ce lien avec un autre cabinet. S&apos;il s&apos;abonne à une offre payante, vous recevez un mois d&apos;abonnement offert, ajouté à votre période payée après vérification par notre équipe.</p>
      <div className="flex flex-wrap items-center gap-2"><code className="rounded bg-slate-100 px-2 py-1">{d.lien}</code><button className="underline text-[#006b42]" onClick={async () => { await navigator.clipboard.writeText(d.lien).catch(() => undefined); setCopie(true); }}>{copie ? "Copié" : "Copier le lien"}</button></div>
      <p className="text-xs text-[#506359]">Votre code : <b>{d.code}</b></p>
      {d.filleuls.length > 0 && <ul className="text-xs">{d.filleuls.map((f, i) => <li key={i}>Cabinet parrainé le {new Date(f.createdAt).toLocaleDateString("fr-FR")} : {STATUT[f.statut] ?? f.statut}</li>)}</ul>}
    </div>
  );
}
