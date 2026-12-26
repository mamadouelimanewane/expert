import { ArrowRight, CheckCircle2, Route, Search, ShieldCheck } from "lucide-react";

/**
 * Aperçu du produit, dessiné en HTML (pas une capture) : l'écran « Que voulez-vous faire ? »
 * et une note de l'agent analyste avec son contrôle des chiffres. Les données sont fictives.
 */
export function ApercuProduit() {
  return (
    <div className="relative" aria-label="Aperçu de l'application (exemple fictif)" role="img">
      <div className="rounded-2xl border border-[#dce4de] bg-white p-4 shadow-xl sm:p-5">
        <div className="mb-3 flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" /><span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" /><span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" />
          <span className="ml-3 truncate rounded-md bg-[#f1f5f2] px-2 py-0.5 text-[10px] text-[#64748b]">Cabinet 360 · Accueil du cabinet</span>
        </div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#006b42]">Tout Cabinet 360, rangé par métier</p>
        <p className="mt-0.5 text-lg font-extrabold">Que voulez-vous faire ?</p>
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#dce4de] px-3 py-2 text-xs text-[#94a3b8]"><Search size={14} /> TVA, rapprochement bancaire, paie, liasse…</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {["Tenir la comptabilité d'un dossier", "Préparer et déposer la TVA", "Clôturer l'exercice", "Faire la paie du mois"].map((t) => (
            <div key={t} className="flex items-center gap-2 rounded-xl border border-[#dce4de] px-3 py-2 text-xs font-semibold"><Route size={13} className="shrink-0 text-[#006b42]" /><span className="truncate">{t}</span><ArrowRight size={12} className="ml-auto shrink-0 text-[#006b42]" /></div>
          ))}
        </div>
      </div>
      <div className="relative -mt-6 ml-6 rounded-2xl border border-[#dce4de] bg-white p-4 shadow-xl sm:-mt-10 sm:ml-16">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-extrabold">Agent analyste · SARL Exemple</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-bold text-[#166534]"><ShieldCheck size={12} /> Vérifiée : 6 chiffres sur 6</span>
        </div>
        <ul className="mt-2 space-y-1 text-xs text-[#334155]">
          <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#dc2626]" /> Trésorerie négative à fin novembre : financement à prévoir.</li>
          <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#d97706]" /> Comptes d&apos;attente à solder avant la clôture.</li>
          <li className="flex gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#0284c7]" /> Électricité en hausse par rapport aux trois mois précédents.</li>
        </ul>
        <p className="mt-2 text-[10px] text-[#64748b]">L&apos;agent propose · l&apos;expert décide</p>
      </div>
    </div>
  );
}
