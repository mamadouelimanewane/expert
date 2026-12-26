import Link from "next/link";
import { ArrowRight, Building2, Calculator, Handshake, Store, Users, Wheat } from "lucide-react";

// Section d'accueil : toutes les formes d'entreprises, chacune selon ses règles.
export const POINTS_FORMES = [
  { icone: Building2, titre: "La forme juridique pilote le dossier", texte: "SA, SARL, SAS, SNC, GIE, coopérative, société civile, entreprenant, succursale : référentiel, imposition et obligations s'adaptent à la forme choisie." },
  { icone: Handshake, titre: "GIE", texte: "Registre des membres et de leurs quotes-parts, répartition du résultat entre les membres, option pour l'impôt sur les sociétés suivie." },
  { icone: Wheat, titre: "Coopératives", texte: "Coopérative simplifiée ou avec conseil d'administration : registre des coopérateurs et des parts, capital libéré, excédent, réserves et ristournes." },
  { icone: Store, titre: "Entreprenants et CGU", texte: "Livre des recettes et registre des achats, trésorerie mois par mois, contribution globale unique calculée et alerte à l'approche du seuil." },
  { icone: Users, titre: "Sociétés de personnes et civiles", texte: "SNC, SCS, SCI, SCP : associés et quotes-parts, imposition de chacun sur sa part, sauf option." },
  { icone: Calculator, titre: "Succursales", texte: "Société mère, refacturations et délai pour apporter la succursale à une société de droit local." },
];

export function SectionFormes() {
  return (
    <section id="formes" className="px-5 sm:px-8 py-12 bg-white border-t border-stone-200 scroll-mt-20" aria-labelledby="formes-titre">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Toutes les formes d&apos;entreprises</p>
            <h2 id="formes-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">Du GIE à la société anonyme, chaque client selon sa forme</h2>
            <p className="mt-3 text-sm sm:text-base text-stone-600 leading-relaxed">Les portefeuilles des cabinets mêlent sociétés commerciales, GIE, coopératives, sociétés civiles et petits entrepreneurs. Cabinet 360 applique à chacun les règles de sa forme juridique et de son régime fiscal.</p>
          </div>
          <Link href="/formes-juridiques" className="shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF] transition-colors">
            <span>Ouvrir les formes juridiques</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POINTS_FORMES.map((p) => (
            <div key={p.titre} className="rounded-xl border border-stone-200 bg-[#FAF9F7] p-5">
              <p.icone className="w-5 h-5 text-[#006B3F]" aria-hidden="true" />
              <h3 className="mt-3 text-base font-bold text-[#18181B]">{p.titre}</h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">{p.texte}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-stone-500">Les statuts, le contrat de groupement et les textes en vigueur font foi ; les montants de CGU sont indicatifs.</p>
      </div>
    </section>
  );
}
