"use client";
import { createRoot } from "react-dom/client";
import { useEffect, useRef } from "react";

type Options = { titre?: string; confirmer?: string; annuler?: string; danger?: boolean };

function Fenetre({ message, o, repondre }: { message: string; o: Options; repondre: (v: boolean) => void }) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") repondre(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [repondre]);
  const danger = o.danger ?? /supprim|effac|désactiv|clôtur|annul|révoqu|retir|purg|réinitialis|déconnect/i.test(message);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) repondre(false); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="c360-conf-titre" aria-describedby="c360-conf-texte" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <h2 id="c360-conf-titre" className="text-lg font-bold text-slate-900 dark:text-slate-100">{o.titre ?? (danger ? "Confirmer cette action" : "Confirmer")}</h2>
        <p id="c360-conf-texte" className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => repondre(false)} className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">{o.annuler ?? "Annuler"}</button>
          <button ref={ok} type="button" onClick={() => repondre(true)} className={`h-10 rounded-lg px-4 text-sm font-semibold text-white shadow-sm ${danger ? "bg-[#b42318] hover:bg-[#912018]" : "bg-[#006b42] hover:bg-[#005535]"}`}>{o.confirmer ?? "Confirmer"}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Remplace la boîte « OK / Annuler » du navigateur par une fenêtre au style de l'application.
 * `if (!(await confirmer("Supprimer ce dossier ?"))) return;`
 */
export function confirmer(message: string, o: Options = {}): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    const hote = document.createElement("div");
    document.body.appendChild(hote);
    const racine = createRoot(hote);
    const precedent = document.activeElement as HTMLElement | null;
    const repondre = (v: boolean) => { racine.unmount(); hote.remove(); precedent?.focus?.(); resolve(v); };
    racine.render(<Fenetre message={message} o={o} repondre={repondre} />);
  });
}
