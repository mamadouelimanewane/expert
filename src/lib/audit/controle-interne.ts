// Évaluation du contrôle interne (ISA 315) et communication des faiblesses (ISA 265), y compris les contrôles
// généraux informatiques. La bibliothèque propose des risques et contrôles types, à adapter au client.

export type Controle = {
  id: string; risque: string; controle: string; type: "PREVENTIF" | "DETECTIF"; nature: "MANUEL" | "AUTOMATIQUE" | "SEMI";
  frequence: string; proprietaire: string;
  cheminement: { fait: boolean; le: string; conclusion: "" | "CONFORME" | "NON_CONFORME"; commentaire: string };
  test: { taille: number; deviations: number; conclusion: "" | "FIABLE" | "NON_FIABLE"; commentaire: string };
};
export type Faiblesse = { id: string; constat: string; consequence: string; recommandation: string; gravite: "SIGNIFICATIVE" | "AUTRE"; reponseDirection: string; controleId?: string };

type Modele = { risque: string; controle: string; type: Controle["type"]; nature: Controle["nature"]; frequence: string };
export const PROCESSUS: Record<string, { libelle: string; informatique?: boolean; controles: Modele[] }> = {
  VENTES: { libelle: "Ventes et créances clients", controles: [
    { risque: "Livraison non facturée", controle: "Rapprochement périodique des bons de livraison et des factures, numérotation continue.", type: "DETECTIF", nature: "MANUEL", frequence: "Hebdomadaire" },
    { risque: "Vente à un client insolvable", controle: "Plafond d'encours par client, validation des dépassements par un responsable.", type: "PREVENTIF", nature: "SEMI", frequence: "À chaque commande" },
    { risque: "Avoir ou remise non autorisé", controle: "Validation des avoirs par une personne distincte de la facturation.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque avoir" },
    { risque: "Créance douteuse non dépréciée", controle: "Revue mensuelle de la balance âgée par la direction financière.", type: "DETECTIF", nature: "MANUEL", frequence: "Mensuelle" },
  ] },
  ACHATS: { libelle: "Achats et dettes fournisseurs", controles: [
    { risque: "Achat non autorisé", controle: "Bon de commande signé selon les délégations de pouvoir.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque achat" },
    { risque: "Facture payée sans réception", controle: "Rapprochement commande, réception et facture avant mise en paiement.", type: "PREVENTIF", nature: "SEMI", frequence: "À chaque facture" },
    { risque: "Fournisseur fictif ou RIB modifié", controle: "Création et modification des fournisseurs et RIB validées par une personne distincte, avec contre-appel.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque modification" },
  ] },
  TRESORERIE: { libelle: "Trésorerie", controles: [
    { risque: "Décaissement non autorisé", controle: "Double signature ou double validation électronique au-delà d'un seuil.", type: "PREVENTIF", nature: "SEMI", frequence: "À chaque paiement" },
    { risque: "Écart non détecté entre banque et comptabilité", controle: "Rapprochement bancaire mensuel revu et signé par une personne distincte.", type: "DETECTIF", nature: "MANUEL", frequence: "Mensuelle" },
    { risque: "Détournement d'espèces", controle: "Plafond de caisse, comptage inopiné, séparation caisse / comptabilisation.", type: "DETECTIF", nature: "MANUEL", frequence: "Mensuelle" },
    { risque: "Paiement mobile money non tracé", controle: "Rapprochement des relevés d'opérateur avec la comptabilité.", type: "DETECTIF", nature: "MANUEL", frequence: "Hebdomadaire" },
  ] },
  PAIE: { libelle: "Paie et personnel", controles: [
    { risque: "Salarié fictif", controle: "Entrées et sorties validées par les ressources humaines, rapprochement effectif / paie.", type: "PREVENTIF", nature: "MANUEL", frequence: "Mensuelle" },
    { risque: "Erreur ou modification non autorisée de salaire", controle: "Revue des variations de paie d'un mois sur l'autre par un responsable.", type: "DETECTIF", nature: "MANUEL", frequence: "Mensuelle" },
    { risque: "Déclarations sociales et fiscales erronées", controle: "Rapprochement livre de paie, déclarations et comptabilité.", type: "DETECTIF", nature: "MANUEL", frequence: "Mensuelle" },
  ] },
  STOCKS: { libelle: "Stocks", controles: [
    { risque: "Écart d'inventaire non expliqué", controle: "Inventaire physique annuel ou tournant, écarts analysés et validés.", type: "DETECTIF", nature: "MANUEL", frequence: "Annuelle" },
    { risque: "Sortie de stock non enregistrée", controle: "Accès physique restreint et bons de sortie obligatoires.", type: "PREVENTIF", nature: "MANUEL", frequence: "Permanente" },
  ] },
  IMMOBILISATIONS: { libelle: "Immobilisations", controles: [
    { risque: "Investissement non autorisé", controle: "Budget d'investissement et validation par la direction.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque investissement" },
    { risque: "Bien sorti mais toujours inscrit", controle: "Inventaire physique périodique rapproché du fichier des immobilisations.", type: "DETECTIF", nature: "MANUEL", frequence: "Annuelle" },
  ] },
  SI: { libelle: "Contrôles généraux informatiques", informatique: true, controles: [
    { risque: "Accès non autorisé au logiciel comptable", controle: "Comptes nominatifs, mots de passe robustes, revue périodique des habilitations.", type: "PREVENTIF", nature: "SEMI", frequence: "Semestrielle" },
    { risque: "Ancien salarié conservant un accès", controle: "Désactivation des comptes à la sortie, rapprochée de la liste du personnel.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque départ" },
    { risque: "Cumul de fonctions incompatibles", controle: "Matrice de séparation des tâches : saisie, validation, paiement et paramétrage confiés à des personnes distinctes.", type: "PREVENTIF", nature: "SEMI", frequence: "Annuelle" },
    { risque: "Modification non testée du logiciel ou du paramétrage", controle: "Changements (mises à jour, paramètres de TVA, plan de comptes) demandés, testés et approuvés avant mise en production.", type: "PREVENTIF", nature: "MANUEL", frequence: "À chaque changement" },
    { risque: "Perte de données", controle: "Sauvegardes automatiques hors site et test de restauration documenté.", type: "PREVENTIF", nature: "AUTOMATIQUE", frequence: "Quotidienne / test annuel" },
    { risque: "Écritures modifiées ou supprimées sans trace", controle: "Journal des modifications activé et revu ; périodes clôturées verrouillées.", type: "DETECTIF", nature: "AUTOMATIQUE", frequence: "Mensuelle" },
    { risque: "Interface ou facture électronique mal transmise", controle: "Contrôle d'exhaustivité des flux (nombre et montant) entre le logiciel de facturation, la plateforme fiscale et la comptabilité.", type: "DETECTIF", nature: "SEMI", frequence: "Mensuelle" },
  ] },
};

const id = () => Math.random().toString(36).slice(2, 10);
export const controleVide = (m?: Modele): Controle => ({ id: id(), risque: m?.risque ?? "", controle: m?.controle ?? "", type: m?.type ?? "PREVENTIF", nature: m?.nature ?? "MANUEL", frequence: m?.frequence ?? "", proprietaire: "", cheminement: { fait: false, le: "", conclusion: "", commentaire: "" }, test: { taille: 0, deviations: 0, conclusion: "", commentaire: "" } });
export const controlesModeles = (processus: string) => (PROCESSUS[processus]?.controles ?? []).map(controleVide);

/** Synthèse d'un processus : contrôles documentés, testés, défaillants ; faiblesses suggérées pour les contrôles défaillants. */
export function etatProcessus(controles: Controle[], faiblesses: Faiblesse[]) {
  const defaillants = controles.filter((c) => c.cheminement.conclusion === "NON_CONFORME" || c.test.conclusion === "NON_FIABLE");
  const sansFaiblesse = defaillants.filter((c) => !faiblesses.some((f) => f.controleId === c.id));
  return {
    total: controles.length, chemines: controles.filter((c) => c.cheminement.fait).length, testes: controles.filter((c) => c.test.conclusion).length,
    fiables: controles.filter((c) => c.test.conclusion === "FIABLE").length, defaillants: defaillants.length,
    suggestions: sansFaiblesse.map((c): Faiblesse => ({ id: id(), controleId: c.id, constat: `Le contrôle « ${c.controle} » ${c.test.conclusion === "NON_FIABLE" ? `n'a pas fonctionné de façon fiable (${c.test.deviations} déviation(s) sur ${c.test.taille})` : "n'est pas appliqué comme décrit"}.`, consequence: `Risque non couvert : ${c.risque.toLowerCase()}.`, recommandation: "", gravite: "AUTRE", reponseDirection: "" })),
    risqueControle: defaillants.length ? "ELEVE" : controles.some((c) => c.test.conclusion === "FIABLE") ? "FAIBLE" : "MOYEN",
  };
}

/** Lettre de communication des faiblesses (ISA 265) : significatives aux organes de gouvernance, autres à la direction. */
export function lettreFaiblesses(o: { cabinet: string; client: string; exercice: number; faiblesses: (Faiblesse & { processus: string })[]; date: Date }) {
  const sig = o.faiblesses.filter((f) => f.gravite === "SIGNIFICATIVE"), autres = o.faiblesses.filter((f) => f.gravite !== "SIGNIFICATIVE");
  const bloc = (l: typeof sig) => l.map((f, i) => [`${i + 1}. ${PROCESSUS[f.processus]?.libelle ?? f.processus} — ${f.constat}`, f.consequence ? `   Conséquence possible : ${f.consequence}` : "", f.recommandation ? `   Recommandation : ${f.recommandation}` : "", f.reponseDirection ? `   Réponse de la direction : ${f.reponseDirection}` : ""].filter(Boolean).join("\n")).join("\n\n");
  return [
    o.cabinet, "", `À l'attention de la direction et des organes de gouvernance de ${o.client}`, "", `Le ${o.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`, "",
    `Objet : faiblesses du contrôle interne relevées lors de l'audit des comptes de l'exercice ${o.exercice}`, "",
    "Madame, Monsieur,", "",
    "Dans le cadre de notre audit, nous avons pris connaissance du contrôle interne pertinent pour l'audit afin de concevoir des procédures appropriées, et non dans le but d'exprimer une opinion sur son efficacité. Les faiblesses ci-dessous sont celles que nous avons relevées ; elles ne constituent pas nécessairement l'ensemble des faiblesses existantes.", "",
    sig.length ? "Faiblesses importantes du contrôle interne" : "", sig.length ? bloc(sig) : "", sig.length ? "" : "",
    autres.length ? "Autres faiblesses" : "", autres.length ? bloc(autres) : "", "",
    "Nous restons à votre disposition pour en discuter et vous accompagner dans la mise en œuvre des recommandations.", "", "Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.", "", o.cabinet,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}
