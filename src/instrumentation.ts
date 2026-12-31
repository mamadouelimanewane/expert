export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ installerRelaisConsole }, { enregistrerErreur }] = await Promise.all([import("@/lib/surveillance/console-serveur"), import("@/lib/surveillance/erreurs")]);
  installerRelaisConsole((e) => enregistrerErreur(e));
}

// Erreurs survenues côté serveur (rendu des pages, routes d'API) : enregistrées
// dans le suivi des erreurs, comme celles du navigateur.
export async function onRequestError(err: unknown, request: { path: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { enregistrerErreur } = await import("@/lib/surveillance/erreurs");
    const e = err instanceof Error ? err : new Error(String(err));
    await enregistrerErreur({ message: `[serveur] ${e.message}`, chemin: request.path, pile: e.stack });
  } catch { /* jamais d'erreur en cascade */ }
}
