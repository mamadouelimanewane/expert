/** Montant en francs CFA, sans décimales, séparateur d'espaces (côté serveur). */
export const fcfaTexte = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
