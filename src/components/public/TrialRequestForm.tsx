"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TRIAL_DAYS } from "@/lib/trial-duration";
import { publicOffers } from "@/lib/public-offers";

export function TrialRequestForm({ initialOffer }: { initialOffer?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data: Record<string, unknown> = Object.fromEntries(new FormData(event.currentTarget));
    // Origine (lien de campagne utm_source ou référent) et code de parrainage (?parrain=CODE).
    const params = new URLSearchParams(window.location.search);
    data.source = (params.get("utm_source") || (document.referrer && !document.referrer.startsWith(window.location.origin) ? new URL(document.referrer).hostname : "")).slice(0, 60);
    data.codeParrainage = (params.get("parrain") || "").toUpperCase().slice(0, 8);
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/catalogue/demande-essai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Enregistrement impossible.");
      router.push("/tableau-de-bord-essai");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Enregistrement impossible.");
      setLoading(false);
    }
  }
  const field = "mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900";
  return <form onSubmit={submit} className="space-y-4">
    <label className="block text-sm font-semibold">Votre nom<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} /></label>
    <label className="block text-sm font-semibold">E-mail professionnel<input name="email" type="email" required maxLength={254} autoComplete="email" className={field} /></label>
    <label className="block text-sm font-semibold">Nom du cabinet ou de l’entreprise<input name="cabinet" required minLength={2} maxLength={160} autoComplete="organization" className={field} /></label>
    <label className="block text-sm font-semibold">Offre souhaitée (facultatif)
      <select name="offer" defaultValue={initialOffer || ""} className={field}>
        <option value="">À définir</option>
        {publicOffers.map(offer => <option key={offer.id} value={offer.id}>{offer.name}</option>)}
      </select>
    </label>
    <label className="block text-sm font-semibold">Besoins particuliers (facultatif)<textarea name="message" maxLength={1500} rows={3} className={field} /></label>
    <button disabled={loading} type="submit" className="rounded-xl bg-[#006b42] px-5 py-3 font-bold text-white disabled:opacity-60">{loading ? "Enregistrement…" : `Enregistrer ma demande et démarrer les ${TRIAL_DAYS} jours`}</button>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </form>;
}
