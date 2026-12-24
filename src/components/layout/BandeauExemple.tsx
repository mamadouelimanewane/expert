"use client";
import { usePathname } from "next/navigation";
import { Info } from "lucide-react";
import { natureExemple } from "@/lib/pages-exemple";

// Bandeau permanent des écrans qui s'ouvrent sur des données d'exemple (imprimé aussi : un document tiré de l'écran le dit).
export function BandeauExemple() {
  const nature = natureExemple(usePathname() ?? "");
  if (!nature) return null;
  return (
    <div role="note" className="flex items-start gap-2 border-b border-[#F5C26B] bg-[#FFF7E6] px-4 py-2 text-sm text-[#7A4A00]">
      <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>{nature === "DONNEES"
        ? <><b>Données d&apos;exemple.</b> Cet écran s&apos;ouvre sur un jeu fictif : les chiffres ne sont pas ceux de votre cabinet tant que vous ne les avez pas remplacés ou importés.</>
        : <><b>Valeurs de départ d&apos;exemple.</b> Remplacez-les par celles du dossier avant d&apos;utiliser le résultat.</>}</p>
    </div>
  );
}
