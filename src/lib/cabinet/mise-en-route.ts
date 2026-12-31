// Mise en route d'un cabinet : les étapes qui mènent du compte ouvert au premier état financier, cochées à partir
// des données réelles du cabinet (jamais déclaratives).

export type Comptes = { profilComplet: boolean; utilisateurs: number; clients: number; balancesOuEcritures: number; lettres: number; portails: number; factures: number };
export type Etape = { cle: string; titre: string; aide: string; href: string; fait: boolean };

export function etapesMiseEnRoute(c: Comptes): Etape[] {
  return [
    { cle: "profil", titre: "Compléter le profil du cabinet", aide: "Raison sociale, NINEA et adresse : ils figurent sur les factures et les lettres de mission.", href: "/settings/cabinet", fait: c.profilComplet },
    { cle: "client", titre: "Créer un premier dossier client", aide: "Ou reprendre vos dossiers depuis Sage, Odoo ou Excel.", href: "/clients", fait: c.clients > 0 },
    { cle: "donnees", titre: "Importer une balance ou saisir des écritures", aide: "Une balance Excel suffit pour produire les états financiers.", href: "/comptabilite/balance", fait: c.balancesOuEcritures > 0 },
    { cle: "etats", titre: "Produire le premier état financier", aide: "Bilan et compte de résultat SYSCOHADA, tirés de la balance.", href: "/comptabilite/export-liasse", fait: c.balancesOuEcritures > 0 && c.clients > 0 },
    { cle: "lettre", titre: "Préparer une lettre de mission", aide: "Signature électronique par le client.", href: "/lettres-mission", fait: c.lettres > 0 },
    { cle: "equipe", titre: "Inviter un collaborateur", aide: "Chacun son compte, avec ses droits.", href: "/settings/admin", fait: c.utilisateurs > 1 },
    { cle: "portail", titre: "Ouvrir le portail d'un client", aide: "Le client y dépose ses pièces et suit son dossier.", href: "/clients", fait: c.portails > 0 },
    { cle: "facture", titre: "Émettre une première facture d'honoraires", aide: "Avec lien de paiement lorsque le paiement en ligne est ouvert.", href: "/billing", fait: c.factures > 0 },
  ];
}
