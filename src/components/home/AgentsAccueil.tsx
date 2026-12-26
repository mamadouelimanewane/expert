import { BookMarked, CalendarClock, Eye, FileLock2, LineChart, Route, ShieldCheck, UserCheck } from "lucide-react";

const AGENTS = [
  { icone: LineChart, titre: "Agent analyste", texte: "Chaque mois, il calcule les chiffres du dossier depuis les écritures validées, relève les points d'attention et rédige une note. Chaque chiffre de la note est revérifié dans les écritures avant de vous être présenté." },
  { icone: CalendarClock, titre: "Missions planifiées", texte: "Confiez-lui un travail récurrent : le point du lundi sur le portefeuille, l'analyse mensuelle d'un dossier. Le rapport arrive dans votre boîte de réception, et peut être écouté." },
  { icone: Route, titre: "Agent planificateur", texte: "Trois scénarios de trésorerie sur six mois et des actions concrètes à proposer au dirigeant. Vous retenez un scénario, la décision est tracée." },
];
const GARANTIES = [
  { icone: UserCheck, titre: "L'agent propose, l'expert décide", texte: "Aucune écriture n'est validée, aucune déclaration déposée, aucun paiement fait par l'IA." },
  { icone: ShieldCheck, titre: "Des chiffres contrôlés", texte: "Un chiffre absent des écritures est signalé : une note n'est jamais présentée comme fiable par défaut." },
  { icone: FileLock2, titre: "Les données du cabinet seulement", texte: "Les agents travaillent sur vos dossiers, sans aller chercher sur internet." },
  { icone: Eye, titre: "Tout est tracé", texte: "Rapports conservés, décisions et modifications inscrites au journal, droits d'usage réglables." },
];

export function AgentsAccueil() {
  return (
    <section id="agents" className="scroll-mt-20 bg-[#10281e] text-white" aria-labelledby="agents-titre">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <p className="text-xs font-bold uppercase tracking-widest text-[#a8e5b8]">Agents IA</p>
        <h2 id="agents-titre" className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Des agents qui préparent le travail, sous la responsabilité de l&apos;expert</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {AGENTS.map((a) => (
            <article key={a.titre} className="rounded-2xl border border-white/15 bg-white/5 p-5">
              <a.icone className="h-6 w-6 text-[#a8e5b8]" aria-hidden="true" />
              <h3 className="mt-3 text-lg font-bold text-white">{a.titre}</h3>
              <p className="mt-2 text-sm leading-6 text-white/80">{a.texte}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 grid gap-4 rounded-2xl bg-white p-5 text-[#192c25] sm:grid-cols-2 lg:grid-cols-4">
          {GARANTIES.map((g) => (
            <div key={g.titre} className="flex gap-3">
              <g.icone className="mt-0.5 h-5 w-5 shrink-0 text-[#006b42]" aria-hidden="true" />
              <div><h3 className="text-sm font-bold text-[#192c25]">{g.titre}</h3><p className="mt-1 text-xs leading-5 text-[#506359]">{g.texte}</p></div>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-white/70"><BookMarked size={14} /> Les agents respectent aussi vos procédures, modèles et vocabulaire, enregistrés dans les connaissances du cabinet.</p>
      </div>
    </section>
  );
}
