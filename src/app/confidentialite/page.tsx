import { PageLegale } from "@/components/legal/PageLegale";

export const metadata = { title: "Politique de confidentialité — Cabinet 360" };

export default function ConfidentialitePage() {
  return (
    <PageLegale titre="Politique de confidentialité" chapeau="Comment Cabinet 360 traite les données personnelles, et quels sont vos droits.">
      <h2>Qui est responsable de quoi</h2>
      <p>Pour les données que les cabinets déposent sur leurs clients, salariés et tiers, <strong>le cabinet est responsable du traitement</strong> et Cabinet 360 agit comme sous-traitant, sur ses instructions (voir l'accord de traitement des données). Pour les données des utilisateurs eux-mêmes (comptes, connexions, facturation de l'abonnement), l'éditeur de Cabinet 360 est responsable du traitement.</p>
      <h2>Données traitées</h2>
      <ul><li>Comptes : nom, prénom, adresse e-mail, rôle, journal des connexions (date, adresse IP, résultat).</li><li>Données déposées par les cabinets : informations comptables, fiscales, sociales et d'audit de leurs clients, pièces justificatives, bulletins de paie.</li><li>Facturation de l'abonnement : coordonnées du cabinet, historique des paiements.</li></ul>
      <h2>Pourquoi</h2>
      <p>Fournir le service, le sécuriser (authentification, détection des accès anormaux), facturer l'abonnement, assister les utilisateurs et respecter les obligations légales. Aucune donnée n'est vendue ni utilisée à des fins publicitaires.</p>
      <h2>Destinataires</h2>
      <p>Les données ne sont accessibles qu'au cabinet concerné et aux personnes qu'il autorise. Elles sont hébergées et traitées par des sous-traitants techniques (hébergement, base de données, envoi de courriels, paiement, intelligence artificielle) listés dans l'accord de traitement des données. L'équipe Cabinet 360 n'accède aux données d'un cabinet qu'à sa demande écrite, et cet accès est journalisé.</p>
      <h2>Transferts hors du Sénégal</h2>
      <p>L'application est hébergée en France ; certains sous-traitants traitent des données dans d'autres pays. Le moteur d'IA de secours ne reçoit jamais les noms, masqués avant tout envoi, et chaque cabinet peut l'interdire ou désactiver l'IA. [Garanties de transfert à préciser au regard de la loi n° 2008-12 et des décisions de la CDP.]</p>
      <h2>Durées de conservation</h2>
      <ul><li>Données des cabinets : pendant le contrat, puis suppression dans les délais prévus aux conditions générales, sauf obligation légale.</li><li>Journal des connexions : 12 mois.</li><li>Données de facturation : durée légale de conservation des pièces comptables.</li></ul>
      <h2>Sécurité</h2>
      <p>Cloisonnement de chaque cabinet vérifié par des tests automatiques, chiffrement des échanges, mots de passe hachés, double authentification, verrouillage après échecs répétés, journal d'audit inaltérable, sauvegardes. Détails sur la page Sécurité.</p>
      <h2>Vos droits</h2>
      <p>Conformément à la loi sénégalaise n° 2008-12 du 25 janvier 2008 sur la protection des données à caractère personnel, vous disposez d'un droit d'accès, de rectification, d'opposition et de suppression. Si vos données ont été déposées par un cabinet, adressez-vous d'abord à lui. Sinon, écrivez à [adresse du délégué à la protection des données]. Vous pouvez aussi saisir la Commission de protection des données personnelles (CDP).</p>
    </PageLegale>
  );
}
