"use client";

import { use, useEffect, useState } from "react";
import { LoadingState } from "@/components/ui/LoadingState";

type R = { recu: { numero: string; date: string; offre: string; periodicite: string; utilisateurs: number; montant: number; codePromo?: string | null; remise?: number | null; periodeDebut: string | null; periodeFin: string | null; reference: string; modeReglement?: string; annule?: { le: string | null; motif: string | null } | null }; client: { nom: string; raisonSociale: string | null; adresse: string | null; ville: string | null; pays: string | null; ninea: string | null; email: string | null } | null; emetteur: { nom: string; adresse: string; ninea: string | null } };
const LIB: Record<string, string> = { PRO: "Pro", GOLD: "Gold" };
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—");

/** Reçu imprimable d'un paiement d'abonnement. */
export default function Recu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [r, setR] = useState<R | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => { fetch(`/api/saas/recu/${id}`).then(async (x) => { const j = await x.json().catch(() => ({})); if (x.ok) setR(j); else setErreur(j.error ?? "Reçu introuvable."); }).catch(() => setErreur("Reçu introuvable.")); }, [id]);
  if (erreur) return <p className="p-8 text-sm text-red-700">{erreur}</p>;
  if (!r) return <LoadingState />;
  return (
    <div className="mx-auto max-w-2xl p-8 bg-white text-[#111] print:p-0">
      <div className="flex justify-between items-start">
        <div><h1 className="text-2xl font-bold" style={{ color: "#111" }}>Reçu de paiement</h1><p className="text-sm">N° {r.recu.numero} — {d(r.recu.date)}</p>{r.recu.annule && <p className="mt-1 text-sm font-bold text-red-700">ANNULÉ le {d(r.recu.annule.le)}{r.recu.annule.motif ? ` — ${r.recu.annule.motif}` : ""}</p>}</div>
        <div className="text-right text-sm"><strong>{r.emetteur.nom}</strong><br />{r.emetteur.adresse}{r.emetteur.ninea && <><br />NINEA {r.emetteur.ninea}</>}</div>
      </div>
      <div className="mt-8 text-sm"><p className="text-xs uppercase text-gray-500">Reçu de</p><strong>{r.client?.raisonSociale || r.client?.nom}</strong><br />{[r.client?.adresse, r.client?.ville, r.client?.pays].filter(Boolean).join(", ")}{r.client?.ninea && <><br />NINEA {r.client.ninea}</>}</div>
      <table className="mt-8 w-full text-sm border-collapse"><thead><tr className="border-b text-left"><th className="py-2">Désignation</th><th className="text-right">Montant</th></tr></thead>
        <tbody><tr className="border-b"><td className="py-3">Abonnement Cabinet 360 {LIB[r.recu.offre] ?? r.recu.offre} — {r.recu.periodicite === "ANNUEL" ? "12 mois" : "1 mois"}, {r.recu.utilisateurs} utilisateur(s)<br /><span className="text-gray-500">Période du {d(r.recu.periodeDebut)} au {d(r.recu.periodeFin)}</span></td><td className="text-right">{r.recu.montant.toLocaleString("fr-FR")} XOF</td></tr>
          <tr><td className="py-3 font-bold">Total payé</td><td className="text-right font-bold">{r.recu.montant.toLocaleString("fr-FR")} XOF</td></tr></tbody></table>
      {r.recu.remise ? <p className="mt-2 text-sm">Remise accordée (code {r.recu.codePromo}) : {r.recu.remise.toLocaleString("fr-FR")} XOF, déduite du montant ci-dessus.</p> : null}
      <p className="mt-6 text-xs text-gray-600">{!r.recu.modeReglement || r.recu.modeReglement === "EN_LIGNE" ? <>Paiement reçu par l&apos;intermédiaire de Versus — référence {r.recu.reference}.</> : <>Règlement reçu {({ VIREMENT: "par virement", ESPECES: "en espèces", CHEQUE: "par chèque", MOBILE_MONEY: "par Mobile Money" } as Record<string, string>)[r.recu.modeReglement] ?? ""}{r.recu.reference && !r.recu.reference.startsWith("horsligne-") ? ` — référence ${r.recu.reference}` : ""}.</>}</p>
      <button className="mt-8 rounded bg-[#006b42] px-4 py-2 text-sm text-white print:hidden" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
    </div>
  );
}
