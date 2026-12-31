import { PageLegale } from "@/components/legal/PageLegale";

export const metadata = { title: "Accord de traitement des données — Cabinet 360" };

const SOUS_TRAITANTS = [
  ["Vercel", "Hébergement de l'application", "France (région de Paris) ; société aux États-Unis"],
  ["MongoDB Atlas", "Base de données et sauvegardes", "[région à compléter]"],
  ["Anthropic", "Moteur d'intelligence artificielle principal", "[à compléter]"],
  ["DeepSeek", "Moteur d'IA de secours, noms masqués, désactivable par le cabinet", "[à compléter]"],
  ["Upstash", "Limitation du nombre de requêtes (adresses IP)", "[à compléter]"],
  ["Meta (WhatsApp Business)", "Messages et pièces envoyés par les clients sur WhatsApp, lorsque le cabinet active ce canal", "[à compléter]"],
  ["[Fournisseur de messagerie]", "Envoi et réception des courriels", "[à compléter]"],
  ["Versus et opérateurs de paiement activés", "Paiement en ligne des honoraires et de l'abonnement", "[à compléter]"],
];

export default function AccordTraitementPage() {
  return (
    <PageLegale titre="Accord de traitement des données" chapeau="Il encadre le traitement, par Cabinet 360, des données personnelles que les cabinets déposent sur la plateforme.">
      <h2>1. Rôles</h2>
      <p>Le cabinet est responsable du traitement des données de ses clients, de leurs salariés et des tiers. Cabinet 360 est sous-traitant : il traite ces données uniquement pour fournir le service et sur les instructions documentées du cabinet.</p>
      <h2>2. Engagements de Cabinet 360</h2>
      <ul><li>Ne traiter les données que pour le service, jamais pour son propre compte, ni pour entraîner des modèles d'intelligence artificielle.</li><li>Garantir la confidentialité des personnes qui y accèdent, liées par un engagement écrit.</li><li>Mettre en œuvre les mesures de sécurité décrites dans la politique de confidentialité et la page Sécurité.</li><li>Aider le cabinet à répondre aux demandes d'exercice des droits des personnes.</li><li>Notifier au cabinet toute violation de données le concernant sans retard injustifié, au plus tard 72 heures après en avoir eu connaissance, avec les informations disponibles.</li><li>À la fin du contrat, restituer les données (export complet) puis les supprimer, sauf obligation légale.</li><li>Mettre à disposition les informations nécessaires pour démontrer le respect de ces engagements.</li></ul>
      <h2>3. Sous-traitants ultérieurs</h2>
      <p>Le cabinet autorise le recours aux sous-traitants ci-dessous. Tout changement lui est annoncé au moins 30 jours à l'avance ; il peut s'y opposer et, à défaut d'accord, résilier sans frais.</p>
      <div className="overflow-x-auto"><table className="mt-3 w-full border-collapse text-sm"><thead><tr className="border-b border-[#E7E5E4] text-left"><th className="py-2 pr-3">Sous-traitant</th><th className="py-2 pr-3">Service</th><th className="py-2">Lieu de traitement</th></tr></thead>
        <tbody>{SOUS_TRAITANTS.map(([n, s, l]) => <tr key={n} className="border-b border-[#E7E5E4]"><td className="py-2 pr-3 font-medium">{n}</td><td className="py-2 pr-3">{s}</td><td className="py-2">{l}</td></tr>)}</tbody></table></div>
      <h2>4. Durée</h2>
      <p>Le présent accord s'applique pendant toute la durée de l'abonnement et jusqu'à la suppression des données. [Accord à faire valider par un juriste avant signature.]</p>
    </PageLegale>
  );
}
