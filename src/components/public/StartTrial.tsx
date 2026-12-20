import Link from "next/link";
import { TRIAL_DAYS } from "@/lib/trial-duration";

export function StartTrial({ light = false }: { light?: boolean }) {
  return <Link href="/abonnement?offre=essai#demande" className={"inline-flex rounded-xl px-5 py-3 font-bold shadow-sm " + (light ? "bg-white text-[#006b42] hover:bg-[#e7f4eb]" : "bg-[#006b42] text-white hover:bg-[#005535]")}>
    {`Démarrer mon essai gratuit de ${TRIAL_DAYS} jours`}
  </Link>;
}
