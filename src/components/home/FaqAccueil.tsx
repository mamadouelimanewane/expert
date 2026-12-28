import { TELEPHONE_AFFICHE } from "@/lib/contact";

const QUESTIONS = [
  { q: "Puis-je essayer avant de m'engager ?", r: "Oui : l'essai gratuit dure 30 jours, avec toutes les fonctions, dans votre propre cabinet déjà rempli de dossiers d'exemple. L'offre Gratuit reste ensuite disponible sans limite de durée (1 utilisateur, 3 dossiers), et les cabinets inscrits à l'Ordre ont des dossiers illimités." },
  { q: "Comment reprendre mes dossiers depuis un autre logiciel ?", r: "L'écran de reprise importe vos balances, grands livres et fichiers d'écritures. L'agent de paramétrage propose ensuite les comptes manquants et les règles d'imputation, que vous validez." },
  { q: "Qui a accès aux données du cabinet ?", r: "Chaque cabinet ne voit que ses propres données. Les accès se règlent par rôle (administrateur, expert, collaborateur), la double authentification est disponible et chaque connexion est inscrite dans un journal consultable." },
  { q: "Que fait exactement l'intelligence artificielle ?", r: "Elle lit les pièces, propose des imputations, rédige des notes d'analyse et des scénarios. Elle ne valide aucune écriture, ne dépose aucune déclaration et ne paie rien : l'expert relit et décide. Les chiffres de ses notes sont revérifiés dans les écritures." },
  { q: "Faut-il une formation pour démarrer ?", r: "Les écrans sont rangés par univers métier, des parcours guidés mènent pas à pas des tâches courantes, et l'assistant « Comment faire… ? » répond aux questions. L'Académie Cabinet 360 propose aussi des cours et un certificat." },
  { q: "Comment se passe le paiement ?", r: "Par utilisateur et par mois, en mensuel ou en annuel (deux mois offerts). Le paiement en ligne passe par un prestataire de paiement local ; un reçu est émis à chaque règlement." },
  { q: "Comment vous joindre ?", r: `Par téléphone ou sur WhatsApp au ${TELEPHONE_AFFICHE}, pour une question, une démonstration ou l'accompagnement de votre cabinet.` },
];

export function FaqAccueil() {
  return (
    <section id="questions" className="scroll-mt-20 bg-[#f6f7f5]" aria-labelledby="faq-titre">
      <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <h2 id="faq-titre" className="text-2xl font-extrabold tracking-tight sm:text-3xl">Questions fréquentes</h2>
        <div className="mt-6 divide-y divide-[#dce4de] rounded-2xl border border-[#dce4de] bg-white">
          {QUESTIONS.map((x) => (
            <details key={x.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">{x.q}<span className="text-xl text-[#006b42] transition-transform group-open:rotate-45" aria-hidden="true">+</span></summary>
              <p className="mt-3 text-sm leading-6 text-[#506359]">{x.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
