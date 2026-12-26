import Link from "next/link";
import { ArrowRight, BookOpenCheck, FolderKanban, HandCoins, Landmark, Receipt, ShieldAlert } from "lucide-react";

// Section d'accueil : associations, ONG, fondations et projets de développement (SYCEBNL).
export const POINTS_ONG = [
  { icone: BookOpenCheck, titre: "Le référentiel SYCEBNL", texte: "Plan de comptes des entités à but non lucratif ; bilan, compte de résultat, tableau des flux de trésorerie et 35 notes annexes ; états des projets de développement ; système applicable (normal ou minimal)." },
  { icone: FolderKanban, titre: "Projets et bailleurs", texte: "Chaque convention de financement avec son bailleur, sa devise et son budget ; les dépenses rattachées rubrique par rubrique, avec alerte de dépassement." },
  { icone: Landmark, titre: "Fonds affectés", texte: "Ce qui a été reçu pour un projet, ce qui a été dépensé et le solde à reporter, suivis sans tableur." },
  { icone: HandCoins, titre: "Registre des donateurs", texte: "Le registre exigé par le texte, numéroté sans interruption, exportable vers Excel, avec un reçu imprimable pour chaque don." },
  { icone: Receipt, titre: "Fiscalité au Sénégal", texte: "Fiche par entité : agrément ONG, programme approuvé, TVA, dons déductibles — chaque règle contrôlée avec sa source." },
  { icone: ShieldAlert, titre: "Vigilance anti-blanchiment", texte: "Dons importants en espèces, dons anonymes et financements venus de l'étranger signalés au cabinet." },
];

export function SectionOng() {
  return (
    <section id="ong" className="px-5 sm:px-8 py-12 bg-white border-t border-stone-200 scroll-mt-20" aria-labelledby="ong-titre">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Associations, ONG, fondations et projets</p>
            <h2 id="ong-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">Vos clients à but non lucratif, tenus selon leurs propres règles</h2>
            <p className="mt-3 text-sm sm:text-base text-stone-600 leading-relaxed">
              Depuis le 1<sup>er</sup> janvier 2024, les associations, ONG, fondations et projets de développement de l&apos;espace OHADA relèvent d&apos;un système comptable qui leur est propre, le SYCEBNL. Cabinet 360 permet à votre cabinet de les tenir à côté de vos clients en SYSCOHADA, dans le même outil.
            </p>
          </div>
          <Link href="/ebnl" className="shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF] transition-colors">
            <span>Ouvrir l&apos;espace associations et ONG</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POINTS_ONG.map((p) => (
            <div key={p.titre} className="rounded-xl border border-stone-200 bg-[#FAF9F7] p-5">
              <p.icone className="w-5 h-5 text-[#006B3F]" aria-hidden="true" />
              <h3 className="mt-3 text-base font-bold text-[#18181B]">{p.titre}</h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">{p.texte}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-stone-500">Les modèles d&apos;états et les règles fiscales sont à valider par l&apos;expert-comptable signataire, comme pour tout dossier.</p>
      </div>
    </section>
  );
}
