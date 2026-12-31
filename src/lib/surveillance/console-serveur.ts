// Les routes d'API attrapent leurs erreurs (try/catch + console.error + réponse 500) : onRequestError ne les voit donc
// jamais. On relaie ces console.error côté serveur vers le suivi des erreurs, avec un garde-fou contre les rafales
// (une même erreur au plus une fois toutes les 5 minutes par instance) et contre toute récursion.

const DERNIER = new Map<string, number>();
const INTERVALLE = 5 * 60_000;
let enCours = false;

export function cleConsole(args: unknown[]) {
  const premier = args.find((a) => typeof a === "string") as string | undefined;
  const err = args.find((a) => a instanceof Error) as Error | undefined;
  const message = [premier, err?.message].filter(Boolean).join(" ").slice(0, 300) || "console.error sans message";
  return { message, pile: err?.stack ?? null };
}

export function doitRelayer(cle: string, maintenant = Date.now()) {
  const d = DERNIER.get(cle);
  if (d !== undefined && maintenant - d < INTERVALLE) return false;
  DERNIER.set(cle, maintenant);
  if (DERNIER.size > 500) DERNIER.delete(DERNIER.keys().next().value as string);
  return true;
}

export function installerRelaisConsole(enregistrer: (e: { message: string; chemin?: string; pile?: string | null }) => Promise<void>) {
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    original(...args);
    if (enCours) return;
    const { message, pile } = cleConsole(args);
    if (!doitRelayer(message)) return;
    enCours = true;
    void enregistrer({ message: `[serveur] ${message}`, chemin: "(route d'API)", pile }).catch(() => undefined).finally(() => { enCours = false; });
  };
}
