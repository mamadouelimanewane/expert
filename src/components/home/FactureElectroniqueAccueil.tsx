import Link from "next/link";
import { BadgeCheck, FileCheck2, RotateCcw, ShieldCheck } from "lucide-react";

// Section de la page d'accueil : la facture électronique obligatoire en Côte d'Ivoire (FNE) et
// préparée pour le Sénégal. Ne promet que ce que l'application fait réellement.
const POINTS = [
  { icone: FileCheck2, titre: "Mentions vérifiées avant l'envoi", texte: "Numéro de contribuable, e-mail et téléphone du client, taux de TVA et motif d'exonération : ce que la DGI exige est contrôlé sur chaque facture." },
  { icone: ShieldCheck, titre: "Certification auprès de la DGI", texte: "Avec la clé de votre espace FNE, la facture d'honoraires est transmise à la plateforme de la DGI selon sa procédure d'interfaçage, puis la référence de certification s'affiche sur la facture." },
  { icone: RotateCcw, titre: "Avoirs certifiés", texte: "Une facture certifiée ne se modifie plus : la correction passe par un avoir, certifié de la même façon." },
  { icone: BadgeCheck, titre: "Sénégal : prêt pour la suite", texte: "Format de facture électronique et contrôles déjà en place ; la transmission s'activera dès la publication de l'arrêté d'application et de la plateforme de la DGID." },
];

export function FactureElectroniqueAccueil() {
  return (
    <section id="facture-electronique" className="scroll-mt-20 bg-[#f4f7f5]" aria-labelledby="fne-titre">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-wide text-[#0b5e3c]">Facture électronique</p>
        <h2 id="fne-titre" className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight text-[#0f1e17] sm:text-4xl">Côte d&apos;Ivoire : la facture normalisée électronique, prise en charge</h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-[#3d5248]">Depuis le 31 janvier 2026, toute facture émise en Côte d&apos;Ivoire doit être certifiée par la plateforme FNE de la Direction générale des impôts avant d&apos;être remise au client. Cabinet 360 s&apos;en charge depuis la facture elle-même.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map(({ icone: Icone, titre, texte }) => (
            <li key={titre} className="rounded-2xl border border-[#e3e8e5] bg-[#FFFFFF] p-5">
              <Icone className="h-6 w-6 text-[#0b5e3c]" aria-hidden />
              <h3 className="mt-3 font-bold text-[#0f1e17]">{titre}</h3>
              <p className="mt-1.5 text-sm leading-6 text-[#3d5248]">{texte}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-[#506359]">La connexion s&apos;active dans Paramètres › Facture électronique et paiements, avec l&apos;adresse et la clé communiquées par la DGI à l&apos;issue de sa phase de test. <Link href="/abonnement?offre=essai#demande" className="font-semibold text-[#0b5e3c] underline">Essayer avec vos dossiers</Link></p>
      </div>
    </section>
  );
}
