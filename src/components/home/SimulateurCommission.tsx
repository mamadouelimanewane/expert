"use client";

import { useState } from "react";
import {
  commissionPartenaire,
  PRIX_PME_MENSUEL,
  PRIX_TPE_MENSUEL,
  TAUX_COMMISSION_PARTENAIRE,
} from "@/lib/commercial/offres";

const xof = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} XOF`;

export function SimulateurCommission() {
  const [pme, setPme] = useState(20);
  const [tpe, setTpe] = useState(10);
  const r = commissionPartenaire(pme, tpe);

  return (
    <div className="rounded-xl bg-[#18181B] text-[#FFFFFF] p-6 sm:p-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F59E0B]">Simulateur</p>
      <h2 className="mt-1 text-xl font-bold text-[#FFFFFF]">Combien rapporte votre portefeuille ?</h2>

      <label className="block mt-6">
        <span className="flex justify-between text-sm">
          <span>PME au niveau Pro ({xof(PRIX_PME_MENSUEL)}/mois)</span>
          <span className="font-bold tabular-nums">{pme}</span>
        </span>
        <input type="range" min={0} max={200} value={pme} onChange={(e) => setPme(Number(e.target.value))} className="w-full mt-2 accent-[#F59E0B]" aria-label="Nombre de PME abonnées" />
      </label>
      <label className="block mt-5">
        <span className="flex justify-between text-sm">
          <span>TPE au niveau Essentiel ({xof(PRIX_TPE_MENSUEL)}/mois)</span>
          <span className="font-bold tabular-nums">{tpe}</span>
        </span>
        <input type="range" min={0} max={300} value={tpe} onChange={(e) => setTpe(Number(e.target.value))} className="w-full mt-2 accent-[#F59E0B]" aria-label="Nombre de TPE abonnées" />
      </label>

      <div className="mt-7 grid grid-cols-2 gap-4 border-t border-[#FFFFFF26] pt-5">
        <div>
          <p className="text-xs text-[#FFFFFFB3]">Votre commission par mois</p>
          <p className="text-2xl font-bold text-[#F59E0B] tabular-nums">{xof(r.mensuelle)}</p>
        </div>
        <div>
          <p className="text-xs text-[#FFFFFFB3]">Sur une année</p>
          <p className="text-2xl font-bold tabular-nums">{xof(r.annuelle)}</p>
        </div>
      </div>
      <p className="mt-4 text-xs text-[#FFFFFF99]">
        {Math.round(TAUX_COMMISSION_PARTENAIRE * 100)} % de {xof(r.abonnements)} d&apos;abonnements mensuels, hors période d&apos;essai, montants hors taxes.
      </p>
    </div>
  );
}
