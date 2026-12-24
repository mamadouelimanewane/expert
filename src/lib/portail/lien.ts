/** Adresse du portail d'un client (le jeton vaut accès : à n'envoyer qu'au client lui-même). */
export function urlPortailClient(token: string): string {
  const base = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://expert-pi.vercel.app";
  return `${base.replace(/\/$/, "")}/portal/${token}`;
}
