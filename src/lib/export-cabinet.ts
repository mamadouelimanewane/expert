// Règles pures de l'export complet d'un cabinet (réversibilité).

/** Champs jamais exportés : secrets d'authentification et empreintes. */
const SECRETS = /(password|secret|token|hash|empreinte|codesSecours|apiKey|cle)$/i;

export function nettoyer(enregistrement: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(enregistrement)) {
    if (SECRETS.test(k)) continue;
    out[k] = v instanceof Uint8Array ? `[binaire ${v.byteLength} octets non exporté]` : v;
  }
  return out;
}

export function nomFichierExport(slug: string, quand = new Date()): string {
  return `cabinet360-export-${slug.replace(/[^a-z0-9-]/gi, "")}-${quand.toISOString().slice(0, 10)}.json`;
}
