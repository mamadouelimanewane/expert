// Envoie une erreur du navigateur au suivi des erreurs (sans bloquer l'écran).
export function signalerErreur(e: unknown, extra: { digest?: string } = {}) {
  try {
    const err = e instanceof Error ? e : new Error(String(e));
    const corps = JSON.stringify({ message: `${err.message}${extra.digest ? ` [${extra.digest}]` : ""}`, chemin: typeof location !== "undefined" ? location.pathname : "", pile: err.stack ?? "" });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) navigator.sendBeacon("/api/erreurs", new Blob([corps], { type: "application/json" }));
    else fetch("/api/erreurs", { method: "POST", headers: { "Content-Type": "application/json" }, body: corps, keepalive: true }).catch(() => {});
  } catch { /* le signalement ne doit jamais provoquer d'autre erreur */ }
}
