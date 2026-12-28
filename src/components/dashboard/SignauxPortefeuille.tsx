import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { signauxPortefeuilleDetail } from "@/lib/portefeuille/signaux-serveur";

// Bloc « Signaux du portefeuille » de la page Aujourd'hui (composant serveur).
export async function SignauxPortefeuille({ cabinetId }: { cabinetId: string }) {
  const detail = await signauxPortefeuilleDetail(cabinetId).catch(() => null);
  if (!detail) return null;
  const { signaux, dossiersAnalyses } = detail;
  const risques = signaux.filter((s) => s.nature === "RISQUE");
  const occasions = signaux.filter((s) => s.nature === "OCCASION");
  const visibles = [...risques.slice(0, 6), ...occasions.slice(0, 2)];
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Signaux du portefeuille</h2>
        <p className="text-xs text-slate-500">{risques.length} point(s) d&apos;attention · {occasions.length} occasion(s) · {dossiersAnalyses} dossier(s) analysé(s), à partir du dernier mois complet</p>
      </div>
      {dossiersAnalyses === 0 ? (
        <p className="py-4 text-sm text-slate-500">Pas encore d&apos;écritures sur les six derniers mois : les signaux (trésorerie, TVA collectée, réponses des clients) apparaîtront dès que les dossiers seront tenus dans Cabinet 360.</p>
      ) : visibles.length === 0 ? (
        <p className="py-4 text-sm text-slate-500">Rien d&apos;anormal sur les dossiers : trésorerie, TVA collectée et réponses des clients dans les habitudes.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {visibles.map((s) => (
            <li key={`${s.clientId}-${s.code}`} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span className={`mr-2 inline-block h-2 w-2 rounded-full align-middle ${s.nature === "RISQUE" ? (s.poids >= 25 ? "bg-red-600" : "bg-amber-500") : "bg-emerald-600"}`} />
                  {s.client} — {s.titre}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{s.detail}</p>
              </div>
              <Link href={s.lien} className="shrink-0 text-[13px] font-semibold text-[#0b5e3c]">Ouvrir</Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/cabinet/opportunites" className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[#0b5e3c]">Occasions de missions sur le portefeuille <ArrowRight size={14} /></Link>
    </section>
  );
}
