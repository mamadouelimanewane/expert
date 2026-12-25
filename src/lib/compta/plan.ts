import { PLAN_REFERENCE } from "./plan-reference";

// Comptes à deux chiffres du SYSCOHADA révisé (intitulés par défaut ; le libellé saisi sur la ligne prime).
export const COMPTES_SYSCOHADA: Record<string, string> = {
  "10": "Capital", "11": "Réserves", "12": "Report à nouveau", "13": "Résultat net de l'exercice", "14": "Subventions d'investissement", "15": "Provisions réglementées et fonds assimilés", "16": "Emprunts et dettes assimilées", "17": "Dettes de location-acquisition", "18": "Dettes liées à des participations et comptes de liaison", "19": "Provisions pour risques et charges",
  "20": "Charges immobilisées", "21": "Immobilisations incorporelles", "22": "Terrains", "23": "Bâtiments, installations techniques et agencements", "24": "Matériel, mobilier et actifs biologiques", "25": "Avances et acomptes versés sur immobilisations", "26": "Titres de participation", "27": "Autres immobilisations financières", "28": "Amortissements", "29": "Dépréciations des immobilisations",
  "31": "Marchandises", "32": "Matières premières et fournitures liées", "33": "Autres approvisionnements", "34": "Produits en cours", "35": "Services en cours", "36": "Produits finis", "37": "Produits intermédiaires et résiduels", "38": "Stocks en cours de route, en consignation ou en dépôt", "39": "Dépréciations des stocks",
  "40": "Fournisseurs et comptes rattachés", "41": "Clients et comptes rattachés", "42": "Personnel", "43": "Organismes sociaux", "44": "État et collectivités publiques", "45": "Organismes internationaux", "46": "Apporteurs, associés et groupe", "47": "Débiteurs et créditeurs divers", "48": "Créances et dettes hors activités ordinaires", "49": "Dépréciations et provisions pour risques à court terme",
  "50": "Titres de placement", "51": "Valeurs à encaisser", "52": "Banques", "53": "Établissements financiers et assimilés", "54": "Instruments de trésorerie", "56": "Banques, crédits de trésorerie et d'escompte", "57": "Caisse", "58": "Régies d'avances, accréditifs et virements internes", "59": "Dépréciations et provisions pour risques à court terme",
  "60": "Achats et variations de stocks", "61": "Transports", "62": "Services extérieurs", "63": "Autres services extérieurs", "64": "Impôts et taxes", "65": "Autres charges", "66": "Charges de personnel", "67": "Frais financiers et charges assimilées", "68": "Dotations aux amortissements", "69": "Dotations aux provisions et aux dépréciations",
  "70": "Ventes", "71": "Subventions d'exploitation", "72": "Production immobilisée", "73": "Variations des stocks de biens et de services produits", "75": "Autres produits", "77": "Revenus financiers et produits assimilés", "78": "Transferts de charges", "79": "Reprises de provisions, de dépréciations et autres",
  "81": "Valeurs comptables des cessions d'immobilisations", "82": "Produits des cessions d'immobilisations", "83": "Charges hors activités ordinaires", "84": "Produits hors activités ordinaires", "85": "Dotations hors activités ordinaires", "86": "Reprises hors activités ordinaires", "87": "Participation des travailleurs", "88": "Subventions d'équilibre", "89": "Impôts sur le résultat",
  "131": "Résultat net : bénéfice", "139": "Résultat net : perte",
};
export const intituleCompte = (c: string) => COMPTES_SYSCOHADA[c] ?? PLAN_REFERENCE[c.slice(0, 3)] ?? COMPTES_SYSCOHADA[c.slice(0, 3)] ?? COMPTES_SYSCOHADA[c.slice(0, 2)] ?? "";

/** Le compte se rattache-t-il à une racine connue du plan de référence (3 chiffres, à défaut 2) ? */
export const racineConnue = (c: string) => !!(PLAN_REFERENCE[c.slice(0, 3)] || COMPTES_SYSCOHADA[c.slice(0, 2)]);

export const JOURNAUX_PAR_DEFAUT = [
  { code: "AC", libelle: "Achats" }, { code: "VE", libelle: "Ventes" }, { code: "BQ", libelle: "Banque" },
  { code: "CA", libelle: "Caisse" }, { code: "OD", libelle: "Opérations diverses" }, { code: "AN", libelle: "À-nouveaux" },
];
