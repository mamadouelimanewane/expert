import { Sparkles } from "lucide-react";
import { StartTrial } from "@/components/public/StartTrial";
import { TRIAL_DAYS } from "@/lib/trial-duration";

export function CatalogueTrialBanner({ active, position }: { active: boolean; position: "top" | "bottom" }) {
  return <section aria-label="Essai gratuit" className={"flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#b3d9bd] bg-gradient-to-r from-[#006b42] to-[#16834f] p-5 text-white shadow-md " + (position === "top" ? "mt-5" : "mt-10")}>
    <div><h2 className="flex items-center gap-2 text-xl font-extrabold sm:text-2xl"><Sparkles size={23} /> Essai gratuit de {TRIAL_DAYS} jours</h2>
      <p className="mt-1 text-sm text-white/90">{active ? "Retrouvez vos espaces métier." : "Explorez les espaces métier de Cabinet 360."}</p></div>
    {active ? <a href="/tableau-de-bord-essai" className="rounded-xl bg-white px-5 py-3 font-bold text-[#006b42]">Accéder au tableau de bord d’essai</a> : <StartTrial light />}
  </section>;
}
