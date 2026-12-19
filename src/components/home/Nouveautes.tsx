import Link from "next/link";
import { ArrowRight, Bot, Building2, CalendarCheck, FileCode2, FileSignature, HeartHandshake, Landmark, Layers, ListChecks, Radar, Sparkles, Wand2 } from "lucide-react";

// Fonctions ajoutées en décembre 2026 (agents IA), présentées sur la page d'accueil avec
// un lien vers l'écran correspondant. Couleurs en hexadécimal explicite : la
// page d'accueil ne doit pas dépendre du thème de l'application.

const NOUVEAUTES = [
  { icone: HeartHandshake, titre: "Associations et ONG", texte: "Le SYCEBNL : projets et bailleurs, fonds affectés, registre des donateurs, états financiers et fiscalité des ONG au Sénégal.", href: "/ebnl", couleur: "#006B3F" },
  { icone: Landmark, titre: "Secteur public", texte: "Gouvernance selon la loi 2022-08, recommandations des organes de contrôle, budget en comptabilité publique, comptabilité des matières.", href: "/secteur-public", couleur: "#1E3A5F" },
  { icone: Building2, titre: "GIE, coopératives, entreprenants", texte: "La forme juridique pilote le dossier : membres et quotes-parts, ristournes, registre de l'entreprenant et CGU.", href: "/formes-juridiques", couleur: "#9A4A0B" },
  { icone: Bot, titre: "Une équipe d'agents IA", texte: "Les agents passent sur tous vos dossiers : ils contrôlent, préparent et relancent. Ils proposent ; votre équipe valide.", href: "/agents", couleur: "#18181B" },
  { icone: CalendarCheck, titre: "Agent de clôture mensuelle", texte: "Chaque mois, ce qui bloque, les charges à payer et les dotations à passer, les écarts à faire expliquer — sur tous les dossiers.", href: "/comptabilite/agent-cloture", couleur: "#006B3F" },
  { icone: ListChecks, titre: "Demandes aux clients", texte: "Une liste vivante : le client répond depuis son espace, chaque réponse est contrôlée, les relances partent seules.", href: "/demandes", couleur: "#0E7490" },
  { icone: FileSignature, titre: "Propositions acceptées en ligne", texte: "Le client signe en ligne : lettre de mission, mission et factures récurrentes se créent d'elles-mêmes, avec un conseil tarifaire.", href: "/commercial/propositions-en-ligne", couleur: "#1E3A5F" },
  { icone: Radar, titre: "Score de risque de 100 % des écritures", texte: "Toutes les écritures notées, une carte de chaleur par cycle, un agent qui suggère les risques d'audit et un autre qui pointe les pièces.", href: "/audit/score-risque", couleur: "#7F1D1D" },
  { icone: Layers, titre: "Grandes entreprises et groupes", texte: "Consolidation SYSCOHADA et audit de groupe ISA 600 : composantes significatives, seuils et instructions aux auditeurs.", href: "/audit/groupe", couleur: "#0F3B5F" },
  { icone: FileCode2, titre: "Facture électronique", texte: "Factures au format international UBL, mentions obligatoires contrôlées, empreinte scellée ; factures fournisseurs lues sans saisie.", href: "/fiscalite/efacture-reception", couleur: "#5B21B6" },
  { icone: Sparkles, titre: "Collègue IA", texte: "Il connaît vos dossiers : il prépare vos rendez-vous, vos priorités et le compte rendu de vos réunions.", href: "/collegue-ia", couleur: "#9A4A0B" },
  { icone: Wand2, titre: "Vos propres agents", texte: "Écrivez un agent en français, comme vous briefez un collaborateur, et lancez-le sur un dossier ou tout le portefeuille.", href: "/agents/personnalises", couleur: "#3B2F63" },
];

export function Nouveautes() {
  return (
    <section id="nouveautes" className="px-5 sm:px-8 py-12 bg-[#FAF9F7] border-t border-stone-200 scroll-mt-20" aria-labelledby="nouveautes-titre">
      <div className="max-w-5xl mx-auto">
        <div className="max-w-2xl mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Nouveau</p>
          <h2 id="nouveautes-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">Tous vos clients, et des agents IA avec votre équipe</h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">Les dernières nouveautés de Cabinet 360 : les associations, les entités publiques, les GIE, les coopératives et les entreprenants tenus selon leurs règles, et des agents qui préparent la clôture, l'audit et la relation client.</p>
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
