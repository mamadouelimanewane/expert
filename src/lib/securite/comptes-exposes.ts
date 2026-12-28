// ─────────────────────────────────────────────────────────────────────────────
// Comptes dont le mot de passe a figuré en clair dans l'historique du dépôt de
// code (fichier CREDENTIALS.md, retiré le 22 août 2026 mais resté lisible dans
// l'historique public jusqu'au passage du dépôt en privé, le 28 décembre 2026).
//
// Tant que leur mot de passe n'a pas été changé APRÈS cette date, ces comptes
// ne peuvent ni se connecter ni garder une session ouverte. Pour les rouvrir,
// le titulaire passe par « Mot de passe oublié » et choisit un mot de passe
// différent de l'ancien.
// ─────────────────────────────────────────────────────────────────────────────

export const COMPTES_EXPOSES = new Set([
  "admin@cabinet360.com",
  "expert@cabinet360.com",
  "collaborator@cabinet360.com",
  "contact@boulangerie-plateau.ci",
  "contact@sib-ci.com",
  "traore@import-export.sn",
]);

/** Date à partir de laquelle un nouveau mot de passe lève le blocage. */
export const FUITE_TRAITEE_LE = new Date("2026-12-28T00:00:00Z");

export function motDePasseExpose(email: string | null | undefined, motDePasseChangeLe: Date | string | null | undefined): boolean {
  if (!email || !COMPTES_EXPOSES.has(email.trim().toLowerCase())) return false;
  if (!motDePasseChangeLe) return true;
  return new Date(motDePasseChangeLe).getTime() < FUITE_TRAITEE_LE.getTime();
}

export const MESSAGE_MOT_DE_PASSE_EXPOSE = "Le mot de passe de ce compte doit être changé : utilisez « Mot de passe oublié » pour en définir un nouveau.";
