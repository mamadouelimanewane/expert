import toolbox from "@/lib/public-toolbox.json";

const groups = [
  ["pilotage-du-cabinet", "Pilotage du cabinet", "Le pilotage quotidien, les échéances et la qualité du cabinet.", "#006b42"],
  ["clients-relation", "Clients & relation", "Les dossiers, échanges et demandes de vos clients.", "#176b87"],
  ["missions-honoraires", "Missions & honoraires", "Les missions, le temps et les honoraires.", "#9b581c"],
  ["agents-ia", "Agents IA", "Les assistants et agents du cabinet.", "#7047a3"],
  ["production-comptable", "Production comptable", "La tenue et la révision des comptes.", "#006b42"],
  ["cloture-etats-financiers", "Clôture & états financiers", "Les travaux de clôture et les états de synthèse.", "#285ea5"],
  ["fiscalite-paie-social", "Fiscalité, paie & social", "Les obligations fiscales et sociales.", "#9b581c"],
  ["audit-commissariat-aux-comptes", "Audit & commissariat aux comptes", "Les contrôles et missions d’audit.", "#7047a3"],
  ["grandes-entreprises-groupes", "Grandes entreprises & groupes", "Les travaux de groupe et l’analyse.", "#176b87"],
  ["conseil-strategie", "Conseil & stratégie", "Les outils d’analyse et de conseil.", "#285ea5"],
  ["tpe-mobile-money-fintech", "TPE, mobile money & fintech", "Les usages des petites entreprises et les paiements.", "#a14b5d"],
  ["plateforme-securite-migration", "Plateforme, sécurité & migration", "Les ressources et la reprise des dossiers.", "#006b42"],
] as const;

export function ToolboxCatalogue() {
  return <section id="boite-a-outils" className="mt-14 scroll-mt-5 border-t border-[#d9e1dc] pt-10" aria-labelledby="toolbox-title">
    <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">La boîte à outils</p>
    <h2 id="toolbox-title" className="mt-2 text-3xl font-extrabold text-[#192c25] sm:text-4xl">Les {toolbox.length} outils de Cabinet 360</h2>
    <p className="mt-3 max-w-3xl text-[#405449]">Retrouvez les outils des douze modules, leur description et la façon de les utiliser.</p>
    <nav aria-label="Modules de la boîte à outils" className="my-6 flex flex-wrap gap-2">
      {groups.map(([id, title], index) => <a key={id} href={"#outils-" + id} style={{ backgroundColor: "#000000", color: "#ffffff" }} className="catalogue-black-link rounded-lg border border-black px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"><span style={{ color: "#ffffff" }}>{String(index + 1).padStart(2, "0")} · {title}</span></a>)}
    </nav>
    <div className="space-y-9">{groups.map(([id, title, description], index) => {
      const tools = toolbox.filter(tool => tool.id.startsWith(id + "-"));
      return <section key={id} id={"outils-" + id} className="scroll-mt-5">
        <header style={{ backgroundColor: "#000000", color: "#ffffff" }} className="catalogue-module-heading flex flex-wrap items-center gap-3 rounded-xl px-5 py-4">
          <span style={{ color: "#ffffff" }} className="catalogue-heading-text text-2xl font-extrabold">{String(index + 1).padStart(2, "0")}</span>
          <div className="flex-1"><h3 style={{ color: "#ffffff" }} className="catalogue-heading-text text-xl font-extrabold">{title}</h3><p style={{ color: "#ffffff" }} className="catalogue-heading-text mt-1 text-sm">{description}</p></div>
          <span style={{ color: "#ffffff" }} className="catalogue-heading-text text-sm font-bold">{tools.length} outils</span>
        </header>
        <div className="mt-4 grid gap-4 md:grid-cols-2">{tools.map(tool => <article key={tool.id} id={"outil-" + tool.id} className="scroll-mt-5 rounded-xl border border-[#d9e1dc] bg-white p-5 shadow-sm">
          <h4 className="font-extrabold text-[#192c25]">{tool.title}</h4>
          <p className="mt-2 text-sm leading-relaxed text-[#34473d]">{tool.description}</p>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[#006b42]">Comment s’en servir</p>
          <p className="mt-1 text-sm leading-relaxed text-[#506359]">{tool.usage}</p>
        </article>)}</div>
      </section>;
    })}</div>
  </section>;
}
