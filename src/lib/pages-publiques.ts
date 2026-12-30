// Pages publiques ajoutées pour le compte et les mentions légales :
// accessibles sans session, hors cloisonnement, sans la barre de l'application.
export const PAGES_PUBLIQUES_COMPTE = ["/mot-de-passe-oublie", "/definir-mot-de-passe", "/conditions", "/mentions-legales", "/confidentialite", "/accord-traitement", "/desinscription", "/statut", "/deconnexion", "/couverture", "/verifier-certificat"];
export const API_PUBLIQUES_COMPTE = ["/api/compte/oubli", "/api/compte/definir", "/api/erreurs", "/api/desinscription", "/api/statut", "/api/compte/certificat"];

export function estPagePubliqueCompte(chemin: string): boolean {
  return PAGES_PUBLIQUES_COMPTE.some((p) => chemin === p || chemin.startsWith(p + "/"));
}
export function estApiPubliqueCompte(chemin: string): boolean {
  return API_PUBLIQUES_COMPTE.some((p) => chemin === p || chemin.startsWith(p + "/"));
}
