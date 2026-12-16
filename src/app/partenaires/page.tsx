import Link from "next/link";
import { ArrowRight, Handshake, Repeat2, Wallet } from "lucide-react";
import { MarketingShell } from "@/components/home/MarketingShell";
import { SimulateurCommission } from "@/components/home/SimulateurCommission";
import { TAUX_COMMISSION_PARTENAIRE } from "@/lib/commercial/offres";

export const metadata = {
  title: "Programme cabinets partenaires — Cabinet 360",
  description: "Les cabinets d'expertise comptable perçoivent 20 % de l'abonnement de chaque PME qu'ils inscrivent sur Cabinet 360.",
};

const taux = Math.round(TAUX_COMMISSION_PARTENAIRE * 100);

const ETAPES = [
  { Icone: Handshake, titre: "Ouvrez votre cabinet", texte: "Gratuit pour les cabinets inscrits à l'Ordre, sans limite de dossiers." },
  { Icone: Repeat2, titre: "Reprenez vos dossiers", texte: "Migration depuis azô, Sage, Odoo, FEC ou Excel, sans ressaisie." },
  { Icone: Wallet, titre: "Inscrivez vos PME", texte: `Vous percevez ${taux} % de leur abonnement chaque mois, versés par Wave, Orange Money ou virement.` },
];

export default function PartenairesPage() {
  return (
    <MarketingShell>
      <section className="px-5 sm:px-8 pt-12 pb-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Programme cabinets partenaires</p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">Votre cabinet gagne à chaque PME que vous équipez.</h1>
            <p className="mt-3 text-sm text-stone-600 leading-relaxed">
              Vous recommandez déjà un outil à vos clients. Avec Cabinet 360, vous percevez {taux} % de l&apos;abonnement de chaque PME inscrite par votre cabinet, tant qu&apos;elle reste abonnée. Vous pouvez aussi inclure l&apos;abonnement dans vos honoraires.
            </p>
            <ol className="mt-8 space-y-5">
              {ETAPES.map(({ Icone, titre, texte }, i) => (
                <li key={titre} className="flex gap-4">
                  <span className="w-10 h-10 shrink-0 rounded-lg bg-[#006B3F] text-[#FFFFFF] flex items-center justify-center">
                    <Icone className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-semibold">{i + 1}. {titre}</p>
                    <p className="text-sm text-stone-600">{texte}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF]">
                Devenir cabinet partenaire <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/tarifs" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold border border-stone-300 hover:bg-stone-100">
                Voir les tarifs
              </Link>
            </div>
          </div>
          <SimulateurCommission />
        </div>
      </section>
    </MarketingShell>
  );
}
