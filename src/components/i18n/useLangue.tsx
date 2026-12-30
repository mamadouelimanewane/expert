"use client";

import { useCallback, useEffect, useState } from "react";
import { COOKIE_LANGUE, LANGUES, langueDuCookie, traduire, type Langue } from "@/lib/i18n/langues";

/** Langue courante (cookie) et traduction des libellés ; le français reste la valeur de secours. */
export function useLangue() {
  const [langue, setLangueEtat] = useState<Langue>("fr");
  useEffect(() => { setLangueEtat(langueDuCookie(document.cookie)); }, []);
  const t = useCallback((texte: string) => traduire(texte, langue), [langue]);
  const changer = (l: Langue) => {
    document.cookie = `${COOKIE_LANGUE}=${l}; path=/; max-age=31536000; samesite=lax`;
    setLangueEtat(l);
    window.location.reload();
  };
  return { langue, t, changer };
}

export function SelecteurLangue({ className = "", sombre = false }: { className?: string; sombre?: boolean }) {
  const { langue, changer, t } = useLangue();
  return (
    <label className={`flex items-center gap-1 text-xs ${className}`}>
      <span className={sombre ? "text-white/70" : "text-muted-foreground"}>{t("Langue")}</span>
      <select aria-label={t("Langue")} value={langue} onChange={(e) => changer(e.target.value as Langue)} className={`rounded border px-1 py-0.5 text-xs ${sombre ? "border-white/30 bg-transparent text-white" : "border-border bg-background"}`}>
        {Object.entries(LANGUES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}
