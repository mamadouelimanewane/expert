import type { ReactNode } from "react";
import { Traduit } from "@/components/i18n/Traduit";

const tr = (x: ReactNode) => (typeof x === "string" ? <Traduit texte={x} /> : x);

/**
 * En-tête commun des écrans : surtitre (l'univers), titre, phrase d'explication, actions à droite.
 * Même taille, même place et même graisse sur tous les écrans.
 */
export function EnTetePage({ surtitre, titre, description, actions }: { surtitre?: string; titre: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {surtitre && <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#006b42]">{tr(surtitre)}</p>}
        <h1 className="page-title !mb-1">{tr(titre)}</h1>
        {description && <p className="text-[0.95rem] leading-relaxed text-slate-600 dark:text-slate-300">{tr(description)}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
