// Modèles de courriers : variables {{...}} remplies avec les données du client et du cabinet, champs à compléter
// [[...]] laissés visibles. Les modèles fournis sont des trames à adapter ; ils ne valent pas consultation juridique.

export type ModeleFourni = { cle: string; titre: string; categorie: string; corps: string };

const ENTETE = "{{cabinet.nom}}\n{{cabinet.adresse}}\n\n{{client.nom}}\n{{client.adresse}}\n\n{{ville}}, le {{date}}\n\n";
const SIGNATURE = "\n\nVeuillez agréer, {{client.civilite}}, l'expression de nos salutations distinguées.\n\n{{expert}}\n{{cabinet.nom}}";

export const MODELES_FOURNIS: ModeleFourni[] = [
  { cle: "ATTESTATION_SUIVI", titre: "Attestation de tenue de comptabilité", categorie: "ATTESTATION", corps: `${ENTETE}Objet : attestation\n\nNous, {{cabinet.nom}}, attestons assurer la tenue de la comptabilité de {{client.nom}} ({{client.forme}}, identifiant fiscal {{client.identifiant}}) depuis le [[date de début de la mission]].\n\nCette attestation est délivrée à la demande de l'intéressé pour servir et valoir ce que de droit.\n\n{{expert}}\n{{cabinet.nom}}` },
  { cle: "DEMANDE_DELAI", titre: "Demande de délai de paiement à l'administration fiscale", categorie: "ADMINISTRATION", corps: `${ENTETE}Objet : demande de délai de paiement — [[impôt et période]]\n\nMadame, Monsieur,\n\nNous intervenons pour le compte de {{client.nom}} (identifiant fiscal {{client.identifiant}}). En raison de [[motif : tensions de trésorerie, retard d'encaissement…]], notre client sollicite un échelonnement du paiement de [[montant]] FCFA selon l'échéancier suivant : [[échéancier proposé]].\n\nNous restons à votre disposition pour tout complément.${SIGNATURE}` },
  { cle: "REPONSE_ADMIN", titre: "Réponse à une demande de renseignements de l'administration", categorie: "ADMINISTRATION", corps: `${ENTETE}Objet : votre demande du [[date]] — référence [[référence]]\n\nMadame, Monsieur,\n\nPour le compte de {{client.nom}}, nous vous prions de trouver ci-joint les éléments demandés : [[liste des pièces]].\n\n[[explications éventuelles]]${SIGNATURE}` },
  { cle: "RELANCE_PIECES", titre: "Relance pour pièces manquantes", categorie: "CLIENT", corps: `${ENTETE}Objet : pièces nécessaires à vos travaux comptables\n\n{{client.civilite}},\n\nPour avancer sur vos travaux, il nous manque encore : [[liste des pièces]].\n\nVous pouvez les déposer directement sur votre espace client. Sans ces éléments avant le [[date]], le respect des échéances déclaratives pourrait être compromis.${SIGNATURE}` },
  { cle: "CONVOCATION_AGO", titre: "Rappel des formalités d'approbation des comptes", categorie: "JURIDIQUE", corps: `${ENTETE}Objet : approbation des comptes de l'exercice [[exercice]]\n\n{{client.civilite}},\n\nLes comptes de l'exercice doivent être approuvés par l'assemblée générale dans les six mois de la clôture. Nous vous proposons de tenir l'assemblée le [[date]] ; nous préparons le procès-verbal et les documents à communiquer aux associés.${SIGNATURE}` },
  { cle: "FIN_MISSION", titre: "Lettre de fin de mission", categorie: "CLIENT", corps: `${ENTETE}Objet : fin de notre mission\n\n{{client.civilite}},\n\nNous prenons acte de votre décision de mettre fin à notre mission à compter du [[date]]. Nous tenons à votre disposition, ou à celle du confrère que vous désignerez, les documents vous appartenant. Les honoraires restant dus s'élèvent à [[montant]] FCFA.${SIGNATURE}` },
];

export type ContexteModele = {
  cabinet: { nom: string; adresse?: string | null; ville?: string | null };
  client: { nom: string; adresse?: string | null; forme?: string | null; identifiant?: string | null; civilite?: string | null };
  expert: string;
  date: Date;
};

/** Remplace les variables connues ; renvoie le texte et les variables restées vides. */
export function remplirModele(corps: string, c: ContexteModele) {
  const valeurs: Record<string, string> = {
    "cabinet.nom": c.cabinet.nom, "cabinet.adresse": c.cabinet.adresse ?? "", ville: c.cabinet.ville ?? "",
    "client.nom": c.client.nom, "client.adresse": c.client.adresse ?? "", "client.forme": c.client.forme ?? "", "client.identifiant": c.client.identifiant ?? "",
    "client.civilite": c.client.civilite || "Madame, Monsieur", expert: c.expert,
    date: c.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  };
  const manquantes = new Set<string>();
  const texte = corps.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k: string) => { const v = valeurs[k]; if (v === undefined || v === "") { manquantes.add(k); return `[[${k}]]`; } return v; });
  const aCompleter = [...new Set([...texte.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]))];
  return { texte: texte.replace(/\n{3,}/g, "\n\n"), manquantes: [...manquantes], aCompleter };
}
