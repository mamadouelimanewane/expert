import Link from "next/link";
import { ArrowRight, Boxes, ClipboardList, FileCheck2, Landmark, ListChecks, Wallet } from "lucide-react";

// Section d'accueil : établissements publics, agences et entreprises publiques (loi 2022-08).
export const POINTS_PUBLIC = [
  { icone: Landmark, titre: "Gouvernance selon la loi 2022-08", texte: "Fiche par entité : statuts mis en conformité, organe délibérant, comités d'audit et des rémunérations, contrôle interne, audit interne — avec une note de conformité et les réunions suivies." },
  { icone: ListChecks, titre: "Tous les contrôles au même endroit", texte: "Commissaire aux comptes, Contrôleur financier, Contrôleur d'État, Cour des comptes, audit interne : chaque recommandation suivie jusqu'à sa mise en œuvre, retards signalés." },
  { icone: FileCheck2, titre: "Programme du commissaire aux comptes", texte: "Les diligences propres aux entités publiques : relations financières avec l'État, commande publique, conventions, continuité d'exploitation." },
  { icone: Wallet, titre: "Budget en comptabilité publique", texte: "Pour les établissements et agences : chaque dépense de l'engagement au paiement, contrôle des crédits disponibles, visa du comptable distinct de l'ordonnateur." },
  { icone: Boxes, titre: "Comptabilité des matières", texte: "Fiches de stock valorisées au coût moyen, entrées et sorties par service, procès-verbal d'inventaire avec les écarts." },
  { icone: ClipboardList, titre: "Portefeuille du cabinet", texte: "Toutes les entités publiques suivies sur un tableau : note de gouvernance, recommandations en retard, taux d'exécution du budget." },
];

export function SectionSecteurPublic() {
  return (
    <section id="secteur-public" className="px-5 sm:px-8 py-12 bg-[#FAF9F7] border-t border-stone-200 scroll-mt-20" aria-labelledby="secteur-public-titre">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Secteur public et entreprises publiques</p>
            <h2 id="secteur-public-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">Les entités publiques de vos portefeuilles, suivies selon leurs règles</h2>
            <p className="mt-3 text-sm sm:text-base text-stone-600 leading-relaxed">
              La loi d&apos;orientation n° 2022-08 du 19 avril 2022 encadre les établissements publics, agences, sociétés nationales et sociétés à participation publique majoritaire. Cabinet 360 aide votre cabinet à les accompagner et à les auditer : gouvernance, contrôles, budget et matières.
            </p>
          </div>
          <Link href="/secteur-public" className="shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF] transition-colors">
            <span>Ouvrir l&apos;espace secteur public</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POINTS_PUBLIC.map((p) => (
            <div key={p.titre} className="rounded-xl border border-stone-200 bg-white p-5">
              <p.icone className="w-5 h-5 text-[#006B3F]" aria-hidden="true" />
              <h3 className="mt-3 text-base font-bold text-[#18181B]">{p.titre}</h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">{p.texte}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-stone-500">Le texte de création et les statuts de chaque entité font foi ; les grilles sont à valider par l&apos;expert-comptable signataire.</p>
      </div>
    </section>
  );
}
