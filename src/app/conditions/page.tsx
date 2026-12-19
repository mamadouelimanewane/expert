import Link from "next/link";
import { PageLegale } from "@/components/legal/PageLegale";

export const metadata = { title: "Conditions générales — Cabinet 360" };

export default function ConditionsPage() {
  return (
    <PageLegale titre="Conditions générales d'utilisation et de vente" chapeau="Elles s'appliquent à tout cabinet qui ouvre un espace Cabinet 360, et à ses utilisateurs.">
      <h2>1. Objet</h2>
      <p>Cabinet 360 est une plateforme en ligne destinée aux cabinets d'expertise comptable, de commissariat aux comptes et de conseil de l'espace OHADA. Elle permet de gérer les clients, missions, honoraires, la production comptable, la clôture, la fiscalité, la paie, l'audit et la relation avec les clients et salariés des clients.</p>
      <h2>2. Ouverture de l'espace et comptes</h2>
      <ul><li>Le cabinet désigne au moins un administrateur, qui invite ses collaborateurs et fixe leurs droits.</li><li>Chaque compte est personnel. Le cabinet veille à ce que ses utilisateurs gardent leurs identifiants secrets et activent la double authentification, obligatoire pour les administrateurs.</li><li>Le cabinet reste responsable des accès qu'il accorde, y compris aux portails de ses clients et à l'espace salarié.</li></ul>
      <h2>3. Offres et prix</h2>
      <p>Les offres et leurs prix sont ceux publiés sur la page <Link href="/tarifs" className="underline">Tarifs</Link> au jour de la souscription, par utilisateur et par mois. La consommation d'intelligence artificielle au-delà de ce que comprend l'offre peut être facturée selon le barème affiché dans l'application. L'accès gratuit réservé aux cabinets inscrits à l'Ordre est accordé sur justificatif, dans les limites décrites sur la page Tarifs. [Modalités de facturation, d'échéance et de révision des prix à compléter.]</p>
      <h2>4. Obligations de l'éditeur</h2>
      <ul><li>Fournir le service avec diligence, en visant une disponibilité de 99,5 % par mois hors maintenance annoncée ; il s'agit d'une obligation de moyens.</li><li>Protéger les données conformément à la <Link href="/confidentialite" className="underline">politique de confidentialité</Link> et à l'<Link href="/accord-traitement" className="underline">accord de traitement des données</Link>.</li><li>Informer le cabinet sans retard injustifié, et au plus tard sous 72 heures, de tout incident de sécurité touchant ses données.</li></ul>
      <h2>5. Obligations du cabinet</h2>
      <ul><li>Utiliser le service conformément à la loi et à ses obligations professionnelles, notamment le secret professionnel et la vigilance anti-blanchiment.</li><li>Vérifier les propositions faites par les fonctions d'intelligence artificielle avant de les valider : l'outil propose, le professionnel décide et reste responsable de ses travaux.</li><li>Ne déposer que des données qu'il est en droit de traiter.</li></ul>
      <h2>6. Intelligence artificielle</h2>
      <p>Les fonctions d'IA envoient aux fournisseurs d'IA les seuls extraits nécessaires à chaque demande. Elles ne valident jamais seules une écriture, une déclaration ou un document. L'administrateur peut désactiver l'IA pour son cabinet dans les paramètres.</p>
      <h2>7. Données du cabinet et réversibilité</h2>
      <p>Les données saisies restent la propriété du cabinet. L'administrateur peut à tout moment télécharger l'export complet des données de son cabinet. En fin de contrat, les données restent accessibles en lecture et en export pendant [30] jours, puis sont supprimées dans un délai de [90] jours, sauf obligation légale de conservation.</p>
      <h2>8. Responsabilité</h2>
      <p>La responsabilité de l'éditeur est limitée aux dommages directs et prouvés, dans la limite des sommes payées par le cabinet au cours des douze derniers mois. [Clause à faire valider par un juriste.]</p>
      <h2>9. Durée et résiliation</h2>
      <p>L'abonnement est conclu pour la durée choisie et se renouvelle sauf résiliation. Chaque partie peut résilier en cas de manquement grave non corrigé dans un délai de 30 jours après mise en demeure. [Préavis et modalités à compléter.]</p>
      <h2>10. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit sénégalais. À défaut d'accord amiable, les tribunaux de Dakar sont compétents. [Clause à faire valider par un juriste.]</p>
    </PageLegale>
  );
}
