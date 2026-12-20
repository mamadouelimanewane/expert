"use client";

import { useMemo, useState } from "react";
import { BarChart3, Bot, BriefcaseBusiness, Building2, Calculator, ClipboardCheck, FileChartColumn, Globe, Layers3, Scale, Search, ShieldCheck, Users, Wallet } from "lucide-react";
import { publicCatalogue } from "@/lib/public-catalogue";
import { HUB_CATEGORIES } from "@/app/bi/hub-modules";

const styles = [
  [BarChart3, "#176b87"], [Users, "#08754d"], [BriefcaseBusiness, "#ad5b1b"],
  [Bot, "#7047a3"], [Calculator, "#08754d"], [ClipboardCheck, "#285ea5"],
  [Scale, "#ad5b1b"], [ShieldCheck, "#7047a3"], [Building2, "#176b87"],
  [FileChartColumn, "#285ea5"], [Wallet, "#a14b5d"], [Globe, "#08754d"],
] as const;

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const hubItems = HUB_CATEGORIES.flatMap(category => category.items);
const descriptions: Record<string, string> = {
  "Boîte de réception": "Centralisez les demandes et les éléments à traiter.",
  "Hub des modules": "Retrouvez les outils et métiers du cabinet.",
  "Cockpit EMOA": "Suivez les indicateurs et les usages régionaux du cabinet.",
  "Agenda partagé": "Organisez les rendez-vous et les échéances de l’équipe.",
  "Supervision": "Suivez l’avancement des travaux et les validations.",
  "Qualité du cabinet": "Consultez les contrôles et les actions qualité.",
  "Rapport mensuel": "Retrouvez les synthèses de pilotage du mois.",
  "Ma journée": "Visualisez vos tâches et priorités du jour.",
};
const modules = publicCatalogue.map((module, index) => ({
  ...module, index,
  cards: module.tools.map(title => {
    const match = hubItems.find(item => normalize(item.label) === normalize(title));
    return { title, icon: match?.icon ?? styles[index][0], description: descriptions[title] ?? match?.desc ?? module.description };
  }),
}));

export function CatalogueCards() {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const term = normalize(query);
    if (!term) return modules;
    return modules.map(module => ({ ...module, cards: module.cards.filter(card =>
      normalize(`${module.title} ${card.title} ${card.description ?? ""}`).includes(term)
    ) })).filter(module => module.cards.length);
  }, [query]);
  return <>
    <div className="relative mt-7">
      <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#537363]" />
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label="Rechercher une fonctionnalité" placeholder="Rechercher un métier ou une fonctionnalité…"
        className="w-full rounded-2xl border border-[#cddbd1] bg-white py-3.5 pl-12 pr-4 text-[#192c25] shadow-sm outline-none focus:border-[#006b42] focus:ring-2 focus:ring-[#006b42]/20" />
    </div>
    <div className="mt-8 space-y-10">
      {shown.length === 0 && <p role="status" className="rounded-xl bg-white p-5 text-[#405449]">Aucune fonctionnalité ne correspond à votre recherche.</p>}
      {shown.map(module => {
        const [CategoryIcon, color] = styles[module.index] ?? [Layers3, "#08754d"];
        return <section key={module.title} id={"module-" + (module.index + 1)} className="scroll-mt-5">
          <div style={{ backgroundColor: "#000000", color: "#ffffff" }} className="catalogue-module-heading mb-4 flex items-start gap-3 rounded-2xl p-4 sm:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: color, color: "#ffffff" }}><CategoryIcon size={22} color="#ffffff" /></span>
            <div style={{ color: "#ffffff" }}><p className="catalogue-heading-text text-xs font-bold uppercase tracking-widest" style={{ color: "#ffffff" }}>Module {String(module.index + 1).padStart(2, "0")}</p>
              <h2 className="catalogue-heading-text text-2xl font-extrabold" style={{ color: "#ffffff" }}>{module.title}</h2>
              <p className="catalogue-heading-text mt-1 text-sm" style={{ color: "#ffffff" }}>{module.description}</p></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {module.cards.map(card => <article key={card.title} className="rounded-2xl border border-[#d9e1dc] bg-white p-5 shadow-sm">
              <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl" style={{ backgroundColor: color + "18", color }}><card.icon size={22} /></span>
              <h3 className="font-extrabold leading-snug text-[#192c25]">{card.title}</h3>
              {card.description && <p className="mt-2 text-sm leading-6 text-[#405449]">{card.description}</p>}
            </article>)}
          </div>
        </section>;
      })}
    </div>
  </>;
}
