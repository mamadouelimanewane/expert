import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/home/MarketingShell";
import { OFFRES_CABINET, OFFRES_ENTREPRISE, TAUX_COMMISSION_PARTENAIRE, type Offre } from "@/lib/commercial/offres";

export const metadata = {
  title: "Tarifs — Cabinet 360",
  description: "Gratuit pour les cabinets inscrits à l'ONECCA. Entreprises dès 5 000 XOF par mois, payable par Wave ou Orange Money.",
};

function CarteOffre({ o }: { o: Offre }) {
  return (
    <div
      className={`relative flex flex-col rounded-xl border p-6 ${
        o.mise ? "bg-[#18181B] border-[#18181B] text-[#FFFFFF]" : "bg-[#FFFFFF] border-stone-200 text-[#18181B]"
      }`}
    >
      {o.mise && (
        <span className="absolute -top-3 left-6 text-[11px] font-semibold px-2.5 py-1 rounded bg-[#F59E0B] text-[#18181B]">
          Le plus choisi
        </span>
      )}
      <h3 className={`text-lg font-bold ${o.mise ? "text-[#FFFFFF]" : "text-[#18181B]"}`}>{o.nom}</h3>
      <p className={`mt-1 text-xs ${o.mise ? "text-[#FFFFFFB3]" : "text-stone-500"}`}>{o.pourQui}</p>
      <p className="mt-5 text-3xl font-bold tracking-tight tabular-nums">{o.prix}</p>
      <p className={`text-xs ${o.mise ? "text-[#FFFFFFB3]" : "text-stone-500"}`}>{o.periode}</p>
      {o.detailPrix && <p className={`mt-1 text-xs font-medium ${o.mise ? "text-[#FCD34D]" : "text-[#B45309]"}`}>{o.detailPrix}</p>}
      <ul className="mt-5 space-y-2 text-sm flex-1">
        {o.inclus.map((i) => (
          <li key={i} className="flex gap-2">
            <Check className={`w-4 h-4 mt-0.5 shrink-0 ${o.mise ? "text-[#F59E0B]" : "text-[#006B3F]"}`} />
            <span>{i}</span>
          </li>
        ))}
      </ul>
      <Link
        href="/login"
        className={`mt-6 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
          o.mise ? "bg-[#F59E0B] hover:bg-[#FBBF24] text-[#18181B]" : "bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF]"
        }`}
      >
        {o.cta} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

export default function TarifsPage() {
  return (
    <MarketingShell>
      <section className="px-5 sm:px-8 pt-12 pb-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Tarifs de lancement · HT</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">Gratuit pour les cabinets. Accessible pour les PME.</h1>
        <p className="mt-3 text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
          Paiement par Wave, Orange Money ou virement, sans carte bancaire et sans engagement. La reprise de vos dossiers depuis un autre logiciel est offerte.
        </p>
      </section>

      <section className="px-5 sm:px-8 py-8" aria-labelledby="titre-cabinets">
        <div className="max-w-6xl mx-auto">
          <h2 id="titre-cabinets" className="text-xl font-bold mb-6">Pour les cabinets d&apos;expertise comptable</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {OFFRES_CABINET.map((o) => <CarteOffre key={o.id} o={o} />)}
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-8" aria-labelledby="titre-entreprises">
        <div className="max-w-6xl mx-auto">
          <h2 id="titre-entreprises" className="text-xl font-bold mb-6">Pour les entreprises</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {OFFRES_ENTREPRISE.map((o) => <CarteOffre key={o.id} o={o} />)}
            <div className="rounded-xl border border-[#006B3F33] bg-[#EEF5F0] p-6 flex flex-col">
              <h3 className="text-lg font-bold text-[#006B3F]">Vous êtes expert-comptable ?</h3>
              <p className="mt-2 text-sm text-stone-700 leading-relaxed flex-1">
                Chaque PME que vous inscrivez vous reverse {Math.round(TAUX_COMMISSION_PARTENAIRE * 100)} % de son abonnement, chaque mois, tant qu&apos;elle reste abonnée.
              </p>
              <Link href="/partenaires" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#006B3F]">
                Calculer ma commission <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-10 bg-[#FFFFFF] border-t border-stone-200" aria-labelledby="titre-questions">
        <div className="max-w-3xl mx-auto">
          <h2 id="titre-questions" className="text-xl font-bold mb-5">Questions fréquentes</h2>
          <dl className="space-y-5 text-sm">
            <div>
              <dt className="font-semibold">Qui a droit à l&apos;offre gratuite Cabinet Essentiel ?</dt>
              <dd className="mt-1 text-stone-600">Les cabinets inscrits à l&apos;Ordre (ONECCA ou ordre national de l&apos;espace OHADA) et les centres de gestion agréés, sur justificatif, sans limite de dossiers.</dd>
            </div>
            <div>
              <dt className="font-semibold">Comment reprendre mes dossiers tenus sous un autre logiciel ?</dt>
              <dd className="mt-1 text-stone-600">
                Exportez les écritures (grand livre, journaux ou FEC) et déposez le fichier dans <Link href="/comptabilite/migration" className="underline">l&apos;outil de migration</Link> : la balance est reconstituée et contrôlée. Nous vous accompagnons gratuitement les 6 premiers mois.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Les prix sont-ils hors taxes ?</dt>
              <dd className="mt-1 text-stone-600">Oui, tous les prix sont indiqués hors taxes, en francs CFA (XOF).</dd>
            </div>
          </dl>
        </div>
      </section>
    </MarketingShell>
  );
}
