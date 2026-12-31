"use client";

import { useLangue } from "@/components/i18n/useLangue";

/** Texte français traduit dans la langue choisie, à défaut affiché en français. Utilisable depuis un composant serveur. */
export function Traduit({ texte }: { texte: string }) {
  const { t } = useLangue();
  return <>{t(texte)}</>;
}
