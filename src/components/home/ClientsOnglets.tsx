"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Building2, Calculator, FileSpreadsheet, ShieldCheck, Users } from "lucide-react";
import { POINTS_ONG } from "./SectionOng";
import { POINTS_PUBLIC } from "./SectionSecteurPublic";
import { POINTS_FORMES } from "./SectionFormes";

const POINTS_SOCIETES = [
  { icone: BookOpen, titre: "Journal SYSCOHADA révisé", texte: "Saisie en partie double, validation numérotée et intangible, lettrage, rapprochement bancaire, clôture avec à-nouveaux." },
  { icone: FileSpreadsheet, titre: "États financiers et liasse", texte: "Bilan, compte de résultat, flux de trésorerie et liasse produits depuis la comptabilité, avec contrôles de cohérence." },
  { icone: Calculator, titre: "TVA et déclarations", texte: "Obligations de chaque dossier, cadrage de la TVA, contrôle avant dépôt et suivi des échéances." },
  { icone: Users, titre: "Paie et social", texte: "Bulletins, contrôle de la paie, espace salarié et paiement groupé par mobile money." },
  { icone: ShieldCheck, titre: "Audit et commissariat", texte: "Missions d'audit, score de risque des écritures, confirmations externes, rapport du commissaire." },
  { icone: Building2, titre: "Groupes", texte: "Multisociété, consolidation et passage aux normes IFRS pour les clients organisés en groupe." },
];

const ONGLETS = [
  { id: "societes", titre: "Sociétés commerciales", sous: "SYSCOHADA révisé", points: POINTS_SOCIETES, lien: { href: "/decouvrir", texte: "Voir les outils de tenue et de clôture" } },
  { id: "ong", titre: "Associations et ONG", sous: "SYCEBNL", points: POINTS_ONG, lien: { href: "/decouvrir", texte: "Voir l'espace associations et ONG" } },
  { id: "public", titre: "Secteur public", sous: "Loi 2022-08", points: POINTS_PUBLIC, lien: { href: "/decouvrir", texte: "Voir l'espace secteur public" } },
  { id: "formes", titre: "GIE, coopératives, entreprenants", sous: "Selon la forme juridique", points: POINTS_FORMES, lien: { href: "/decouvrir", texte: "Voir les formes juridiques" } },
];

/** Les types de clients d'un cabinet, réunis en une section à onglets. */
export function ClientsOnglets() {
  const [actif, setActif] = useState(ONGLETS[0].id);
  const o = ONGLETS.find((x) => x.id === actif) ?? ONGLETS[0];
  return (
    <section id="clients" className="scroll-mt-20 bg-white" aria-labelledby="clients-titre">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">Tous les clients d&apos;un cabinet</p>
        <h2 id="clients-titre" className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">Chaque client tenu selon ses propres règles</h2>
        <p className="mt-3 max-w-3xl text-[#506359]">Sociétés, associations, entités publiques, GIE et petits entrepreneurs : chacun avec son référentiel, son régime fiscal et ses obligations, dans le même outil.</p>
        <div role="tablist" aria-label="Types de clients" className="mt-8 flex gap-2 overflow-x-auto pb-1">
          {ONGLETS.map((x) => (
            <button key={x.id} type="button" role="tab" id={`onglet-${x.id}`} aria-selected={x.id === actif} aria-controls={`panneau-${x.id}`} onClick={() => setActif(x.id)}
              className={`shrink-0 rounded-xl border px-4 py-2.5 text-left transition-colors ${x.id === actif ? "border-[#006b42] bg-[#006b42] text-white" : "border-[#dce4de] bg-white hover:border-[#006b42]"}`}>
              <span className="block text-sm font-bold">{x.titre}</span>
              <span className={`block text-[11px] ${x.id === actif ? "text-white/80" : "text-[#64748b]"}`}>{x.sous}</span>
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panneau-${o.id}`} aria-labelledby={`onglet-${o.id}`} className="mt-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {o.points.map((p) => (
              <div key={p.titre} className="rounded-xl border border-[#e7e5e4] bg-[#faf9f7] p-5">
                <p.icone className="h-5 w-5 text-[#006b42]" aria-hidden="true" />
                <h3 className="mt-3 font-bold">{p.titre}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#57534e]">{p.texte}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#78716c]">Les modèles d&apos;états et les règles fiscales sont à valider par l&apos;expert-comptable signataire, comme pour tout dossier.</p>
            <Link href={o.lien.href} className="inline-flex items-center gap-1.5 text-sm font-bold text-[#006b42]">{o.lien.texte} <ArrowRight size={15} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
