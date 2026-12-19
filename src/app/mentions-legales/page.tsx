import { PageLegale } from "@/components/legal/PageLegale";

export const metadata = { title: "Mentions légales — Cabinet 360" };

export default function MentionsLegalesPage() {
  return (
    <PageLegale titre="Mentions légales" chapeau="Informations sur l'éditeur et l'hébergement du service.">
      <h2>Éditeur</h2>
      <p>Le service Cabinet 360 est édité par [raison sociale], [forme juridique] au capital de [montant] FCFA, immatriculée au RCCM de [ville] sous le numéro [RCCM], NINEA [NINEA], dont le siège est situé [adresse], Sénégal.</p>
      <p>Directeur de la publication : [nom]. Contact : [adresse e-mail], [téléphone].</p>
      <h2>Hébergement</h2>
      <p>L'application est hébergée par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis, sur des serveurs situés dans la région de Paris (France). La base de données est hébergée par MongoDB, Inc. (service MongoDB Atlas), [région du cluster à compléter].</p>
      <h2>Propriété intellectuelle</h2>
      <p>Le logiciel, sa marque, ses textes et ses interfaces sont protégés. Toute reproduction non autorisée est interdite. Les données saisies par les cabinets restent leur propriété.</p>
      <h2>Signaler un problème de sécurité</h2>
      <p>Toute vulnérabilité ou tout incident peut être signalé à [adresse de signalement sécurité]. Les signalements de bonne foi sont traités en priorité et ne donnent lieu à aucune poursuite.</p>
    </PageLegale>
  );
}
