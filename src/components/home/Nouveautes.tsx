import Link from "next/link";
import { ArrowRight, Gavel, ShieldCheck, Coins, ScanLine, Network, MessageSquare, Users, Smartphone, ShieldAlert } from "lucide-react";

// Fonctions ajoutées en décembre 2026, présentées sur la page d'accueil avec
// un lien vers l'écran correspondant. Couleurs en hexadécimal explicite : la
// page d'accueil ne doit pas dépendre du thème de l'application.

const NOUVEAUTES = [
  { icone: Gavel, titre: "Réponse aux appels d'offres", texte: "L'IA lit l'avis, calcule s'il faut y aller, vérifie les pièces à la date limite et rédige l'offre technique à partir de vos seules références et CV.", href: "/appels-offres", couleur: "#006B3F" },
  { icone: ShieldCheck, titre: "Commissariat aux comptes", texte: "Mandats et échéances, sociétés tenues de nommer un CAC (AUSCGIE) avec contrôle d'indépendance, seuil de signification et échantillonnage.", href: "/cac", couleur: "#7F1D1D" },
  { icone: Coins, titre: "Encours et budgets", texte: "Le travail fait et pas encore facturé, les missions qui dépassent leur budget — et la facture préparée en un clic.", href: "/cabinet/encours", couleur: "#9A4A0B" },
  { icone: ScanLine, titre: "Inventaires physiques sur mobile", texte: "Comptage même sans réseau, scan des codes-barres, photo et état des biens, écarts valorisés et écritures de sortie proposées.", href: "/inventaire", couleur: "#1E3A5F" },
  { icone: Network, titre: "Comptabilité analytique", texte: "Sections, clés de répartition et prestations réciproques sur la balance du client : coût des unités d'œuvre et résultat par activité.", href: "/analytique", couleur: "#0F5257" },
  { icone: Smartphone, titre: "Relevés Wave et Orange Money", texte: "Le relevé mobile money devient des écritures justifiées ; chaque paiement sans pièce est réclamé au client par WhatsApp.", href: "/mobile-money/import-releve", couleur: "#C2410C" },
  { icone: ShieldAlert, titre: "Sentinelle fiscale", texte: "Ce qu'un contrôle relèverait, repéré avant lui : déclarations en retard, seuil de la CGU, ventes sans TVA, encaissements non déclarés.", href: "/fiscalite/sentinelle", couleur: "#55601A" },
  { icone: Users, titre: "Portails clients par segment", texte: "Un espace simple pour la TPE, des indicateurs pour la PME, missions et livrables pour la grande entreprise.", href: "/clients", couleur: "#3B2F63" },
  { icone: MessageSquare, titre: "Messagerie et visioconférence", texte: "Canaux d'équipe, messages directs et conversation avec chaque client, notes internes, fichiers, et visio sans installation.", href: "/messagerie", couleur: "#18181B" },
];

export function Nouveautes() {
  return (
    <section id="nouveautes" className="px-5 sm:px-8 py-12 bg-[#FAF9F7] border-t border-stone-200 scroll-mt-20" aria-labelledby="nouveautes-titre">
      <div className="max-w-5xl mx-auto">
        <div className="max-w-2xl mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Nouveau</p>
          <h2 id="nouveautes-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">De quoi gagner plus de missions, et facturer tout ce qui est fait</h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">Les derniers modules de Cabinet 360 : soumissionner et certifier, compter sur le terrain, piloter la rentabilité, et garder le lien avec chaque client.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {NOUVEAUTES.map((n) => (
            <Link key={n.titre} href={n.href} className="group flex flex-col rounded-xl border border-stone-200 bg-[#FFFFFF] p-5 transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ background: `${n.couleur}14`, color: n.couleur }}><n.icone className="h-5 w-5" /></span>
              <h3 className="mt-3 text-base font-bold text-[#18181B]">{n.titre}</h3>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-stone-600">{n.texte}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#006B3F]">Découvrir<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
