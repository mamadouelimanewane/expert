import { Database, EyeOff, FileLock2, KeyRound, Lock, ScrollText, ServerCog, ShieldCheck } from "lucide-react";
import { MarketingShell } from "@/components/home/MarketingShell";

export const metadata = {
  title: "Sécurité et confidentialité — Cabinet 360",
  description: "Comment Cabinet 360 protège les données des cabinets et de leurs clients : cloisonnement, traçabilité, intelligence artificielle maîtrisée.",
};

// Page de confiance : uniquement ce qui est réellement en place dans l'application.
// Aucune certification n'est revendiquée tant qu'elle n'est pas obtenue.
const POINTS = [
  { icone: Database, titre: "Chaque cabinet dans son compartiment", texte: "Toutes les données portent l'identifiant de leur cabinet ; chaque lecture et chaque écriture est filtrée automatiquement sur le cabinet de la personne connectée. Un cabinet ne peut ni voir ni modifier les dossiers d'un autre." },
  { icone: KeyRound, titre: "Accès des clients par lien personnel", texte: "Le portail client s'ouvre par un lien personnel, long et non devinable, que le cabinet peut désactiver à tout moment. Le client ne voit que son propre dossier et ce que le cabinet a choisi de lui ouvrir." },
  { icone: ScrollText, titre: "Journal d'audit inaltérable", texte: "Les actions sensibles (validation, extourne, émission de facture, signature) sont tracées dans un journal en ajout seul : ses lignes ne peuvent être ni modifiées ni supprimées depuis l'application." },
  { icone: Lock, titre: "Périodes verrouillées, écritures extournées", texte: "Une période clôturée est verrouillée : plus aucune écriture n'y entre. Une écriture validée ne s'efface pas, elle s'extourne, avec son motif." },
  { icone: FileLock2, titre: "Documents scellés", texte: "Les lettres de mission acceptées en ligne et les factures électroniques sont scellées par une empreinte numérique SHA-256 horodatée : toute modification ultérieure est détectable." },
  { icone: KeyRound, titre: "Signature électronique vérifiée", texte: "Le signataire reçoit un lien personnel et un code à usage unique sur son adresse e-mail ; le document est scellé par son empreinte avant l'envoi, et toute modification bloque la signature. Chaque signature conserve son dossier de preuve (horodatage, adresse IP, navigateur, sceau). Il s'agit d'une signature électronique simple, non qualifiée." },
  { icone: EyeOff, titre: "Intelligence artificielle maîtrisée", texte: "L'IA propose, l'expert décide : aucune écriture n'est comptabilisée sans validation humaine. Le moteur principal est Claude (Anthropic), dont l'offre professionnelle n'utilise pas les données transmises pour entraîner ses modèles. Un moteur de secours ne reçoit que des textes dont les noms des tiers sont masqués, et chaque cabinet peut le désactiver." },
  { icone: ServerCog, titre: "Hébergement et transport", texte: "L'application est servie depuis la région de Paris, avec des échanges chiffrés (HTTPS) et des en-têtes de sécurité stricts (politique de contenu, protection contre l'intégration malveillante)." },
  { icone: Lock, titre: "Connexion protégée", texte: "Double authentification par code à 6 chiffres (obligatoire pour les administrateurs du cabinet), codes de secours à usage unique, verrouillage progressif après cinq échecs, sessions limitées à 12 heures, mots de passe d'au moins 12 caractères. L'administrateur consulte le journal des connexions de son cabinet." },
  { icone: Database, titre: "Vos données restent les vôtres", texte: "L'administrateur télécharge à tout moment l'export complet des données de son cabinet. Il peut aussi désactiver toute l'intelligence artificielle : aucune donnée n'est alors envoyée à un moteur d'IA." },
  { icone: ShieldCheck, titre: "Consommation d'IA transparente", texte: "Chaque appel à l'IA est enregistré par cabinet : fonction, moteur utilisé, coût en crédits. Le cabinet choisit son niveau de qualité et voit sa consommation en temps réel." },
];

export default function SecuritePage() {
  return (
    <MarketingShell>
      <section className="px-5 pb-8 pt-12 sm:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#006B3F]">Sécurité et confidentialité</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#18181B] sm:text-4xl">Le secret professionnel, appliqué au logiciel</h1>
          <p className="mt-4 text-lg text-stone-600">Un cabinet d&apos;expertise comptable détient les données les plus sensibles de ses clients. Voici, concrètement, comment Cabinet 360 les protège.</p>
        </div>
      </section>
      <section className="px-5 pb-16 sm:px-8">
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2">
          {POINTS.map((p) => (
            <div key={p.titre} className="rounded-xl border border-stone-200 bg-[#FFFFFF] p-6">
              <p.icone className="h-6 w-6 text-[#006B3F]" />
              <h2 className="mt-3 font-bold text-[#18181B]">{p.titre}</h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{p.texte}</p>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-8 max-w-4xl rounded-xl border border-stone-200 bg-[#FFFFFF] p-6 text-sm text-stone-600">
          <h2 className="font-bold text-[#18181B]">Ce qui est en cours</h2>
          <p className="mt-2">La démarche ISO/IEC 27001 est engagée : diagnostic des 93 mesures réalisé, politiques de sécurité et procédure d&apos;incident rédigées, plan d&apos;action en cours, avec un objectif de certification en 2027. Nous préparons aussi le raccordement à la plateforme de facture électronique de la DGID dès son ouverture officielle. Nous ne revendiquons aucune certification tant qu&apos;elle n&apos;est pas obtenue.</p>
          <p className="mt-2">Une question de sécurité, un audit à mener pour votre cabinet ? Nous répondons sur pièces. Voir aussi la <a href="/confidentialite" className="underline">politique de confidentialité</a> et l&apos;<a href="/accord-traitement" className="underline">accord de traitement des données</a>.</p>
        </div>
      </section>
    </MarketingShell>
  );
}
