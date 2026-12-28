// ─────────────────────────────────────────────────────────────────────────────
// Facture normalisée électronique (FNE) — Côte d'Ivoire.
//
// Depuis le 31 janvier 2026, toute facture émise en Côte d'Ivoire est certifiée
// par la plateforme de la DGI avant d'être remise au client. Ce module suit la
// « Procédure d'interfaçage des entreprises par API » publiée par la DGI
// (mai 2025) :
//   • certification d'une facture de vente : POST {url}/external/invoices/sign
//   • certification d'un avoir             : POST {url}/external/invoices/{id}/refund
//   • authentification « Bearer » avec la clé visible dans l'espace FNE de
//     l'entreprise (onglet Paramétrage), après validation par la DGI.
//
// L'URL de production est communiquée par la DGI à chaque entreprise après la
// phase de test. Tant que l'adresse et la clé ne sont pas configurées, rien
// n'est transmis et aucun numéro de certification n'est inventé.
// ─────────────────────────────────────────────────────────────────────────────

export const URL_TEST_FNE = "http://54.247.95.108/ws";

export type TemplateFne = "B2B" | "B2C" | "B2G" | "B2F";
export type MoyenPaiementFne = "cash" | "card" | "check" | "mobile-money" | "transfer" | "deferred";
/** TVA 18 % ; TVAB 9 % ; TVAC 0 % exonération conventionnelle ; TVAD 0 % exonération légale. */
export type TaxeFne = "TVA" | "TVAB" | "TVAC" | "TVAD";

export type ConfigFne = {
  url: string;
  cle: string;
  pointDeVente: string;
  etablissement: string;
};

export type LigneFne = { designation: string; quantite: number; prixUnitaireHT: number; reference?: string | null; unite?: string | null };

export type FactureFne = {
  numero: string;
  client: { nom: string; ncc?: string | null; email?: string | null; telephone?: string | null; pays?: string | null; public?: boolean };
  lignes: LigneFne[];
  tauxTva: number;
  /** Requis pour une facture à 0 % : CONVENTIONNELLE (TVAC) ou LEGALE (TVAD). */
  exoneration?: "CONVENTIONNELLE" | "LEGALE" | null;
  moyenPaiement?: MoyenPaiementFne;
  vendeur?: string | null;
  message?: string | null;
  devise?: string | null;
  tauxDevise?: number | null;
};

export type VerificationFne = { conforme: boolean; erreurs: string[]; avertissements: string[] };

const NCC = /^\d{7}[A-Z]$/i;

export function templateDe(c: FactureFne["client"]): TemplateFne {
  if (c.pays && c.pays.toUpperCase() !== "CI") return "B2F";
  if (c.public) return "B2G";
  if (c.ncc?.trim()) return "B2B";
  return "B2C";
}

export function taxeDe(taux: number, exoneration?: FactureFne["exoneration"]): TaxeFne | null {
  if (taux === 18) return "TVA";
  if (taux === 9) return "TVAB";
  if (taux === 0) return exoneration === "CONVENTIONNELLE" ? "TVAC" : exoneration === "LEGALE" ? "TVAD" : null;
  return null;
}

/** Contrôles faits avant l'envoi, sur les champs que la DGI déclare obligatoires. */
export function verifierFne(f: FactureFne): VerificationFne {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const template = templateDe(f.client);
  if (!f.client.nom?.trim()) erreurs.push("Nom ou raison sociale du client absent.");
  if (!f.client.email?.trim()) erreurs.push("E-mail du client absent (exigé par la DGI).");
  if (!f.client.telephone?.trim()) erreurs.push("Téléphone du client absent (exigé par la DGI).");
  if (template === "B2B") {
    if (!NCC.test((f.client.ncc ?? "").replace(/\s/g, ""))) avertissements.push("Le numéro de compte contribuable (NCC) du client ne semble pas au format habituel (7 chiffres et une lettre).");
  }
  if (template === "B2F" && f.devise && f.devise !== "XOF" && !(Number(f.tauxDevise) > 0)) erreurs.push("Facture en devise : le taux de change est obligatoire.");
  if (!f.lignes.length) erreurs.push("Aucune ligne de facture.");
  f.lignes.forEach((l, i) => {
    if (!l.designation?.trim()) erreurs.push(`Ligne ${i + 1} : désignation absente.`);
    if (!(l.quantite > 0)) erreurs.push(`Ligne ${i + 1} : quantité invalide.`);
    if (!(l.prixUnitaireHT >= 0)) erreurs.push(`Ligne ${i + 1} : prix unitaire invalide.`);
  });
  if (!taxeDe(f.tauxTva, f.exoneration)) {
    erreurs.push(f.tauxTva === 0
      ? "Facture à 0 % : précisez s'il s'agit d'une exonération conventionnelle (TVAC) ou légale (TVAD)."
      : `Taux de TVA ${f.tauxTva} % non prévu par la FNE (18 %, 9 % ou 0 %).`);
  }
  return { conforme: erreurs.length === 0, erreurs, avertissements };
}

/** Corps JSON attendu par l'API « Certification de facture de vente ». */
export function versPayloadFne(f: FactureFne, config: Pick<ConfigFne, "pointDeVente" | "etablissement">) {
  const template = templateDe(f.client);
  const taxe = taxeDe(f.tauxTva, f.exoneration) ?? "TVA";
  const devise = f.devise && f.devise !== "XOF" ? f.devise : null;
  return {
    invoiceType: "sale" as const,
    paymentMethod: f.moyenPaiement ?? "transfer",
    template,
    isRne: false,
    ...(template === "B2B" ? { clientNcc: (f.client.ncc ?? "").replace(/\s/g, "").toUpperCase() } : {}),
    clientCompanyName: f.client.nom,
    clientPhone: String(f.client.telephone ?? "").replace(/\s/g, ""),
    clientEmail: f.client.email ?? "",
    ...(f.vendeur ? { clientSellerName: f.vendeur } : {}),
    pointOfSale: config.pointDeVente,
    establishment: config.etablissement,
    commercialMessage: f.message ?? `Facture ${f.numero}`,
    ...(devise ? { foreignCurrency: devise, foreignCurrencyRate: Number(f.tauxDevise) || 0 } : { foreignCurrency: "", foreignCurrencyRate: 0 }),
    items: f.lignes.map((l) => ({
      ...(l.reference ? { reference: l.reference } : {}),
      description: l.designation,
      quantity: l.quantite,
      amount: Math.round(l.prixUnitaireHT),
      ...(l.unite ? { measurementUnit: l.unite } : {}),
      taxes: [taxe],
    })),
  };
}

export type EtatFne = {
  statut: "NON_CONFIGUREE" | "CERTIFIEE" | "ECHEC";
  at: string;
  reference?: string | null;
  token?: string | null;
  ncc?: string | null;
  invoiceId?: string | null;
  itemIds?: string[];
  stickers?: number | null;
  alerte?: string | null;
  message?: string | null;
};

const urlBase = (u: string) => u.trim().replace(/\/+$/, "");

async function appeler(config: ConfigFne, chemin: string, corps: unknown, fetcher: typeof fetch = fetch) {
  const r = await fetcher(`${urlBase(config.url)}${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${config.cle}` },
    body: JSON.stringify(corps),
    signal: AbortSignal.timeout(25_000),
  });
  const texte = await r.text();
  let json: Record<string, unknown> | null = null;
  try { json = JSON.parse(texte) as Record<string, unknown>; } catch { json = null; }
  return { ok: r.ok, status: r.status, texte, json };
}

function lireReponse(json: Record<string, unknown>): Omit<EtatFne, "statut" | "at"> {
  const inv = (json.invoice ?? {}) as Record<string, unknown>;
  const items = Array.isArray(inv.items) ? (inv.items as Record<string, unknown>[]) : [];
  return {
    reference: String(json.reference ?? inv.reference ?? "") || null,
    token: String(json.token ?? inv.token ?? "") || null,
    ncc: String(json.ncc ?? "") || null,
    invoiceId: String(inv.id ?? "") || null,
    itemIds: items.map((i) => String(i.id ?? "")).filter(Boolean),
    stickers: typeof json.balance_sticker === "number" ? json.balance_sticker : null,
    alerte: typeof json.warning === "string" ? json.warning : json.warning ? String(json.warning) : null,
    message: null,
  };
}

const messageErreur = (status: number, texte: string, json: Record<string, unknown> | null) => {
  const detail = json ? String(json.message ?? json.error ?? "") : "";
  const base = status === 401 ? "Clé FNE refusée par la DGI (401)." : status === 400 ? "Facture refusée par la DGI (400)." : `Plateforme FNE indisponible (HTTP ${status}).`;
  return `${base}${detail ? ` ${detail}` : texte ? ` ${texte.slice(0, 200)}` : ""}`;
};

/** Certifie une facture de vente. Sans configuration complète, n'envoie rien. */
export async function certifierFne(config: ConfigFne | null, payload: ReturnType<typeof versPayloadFne>, fetcher?: typeof fetch): Promise<EtatFne> {
  const at = new Date().toISOString();
  if (!config?.url || !config.cle) return { statut: "NON_CONFIGUREE", at, message: "Connexion FNE non configurée (Paramètres › Facture électronique) : facture vérifiée, non certifiée." };
  try {
    const r = await appeler(config, "/external/invoices/sign", payload, fetcher);
    if (!r.ok || !r.json) return { statut: "ECHEC", at, message: messageErreur(r.status, r.texte, r.json) };
    const lu = lireReponse(r.json);
    if (!lu.reference) return { statut: "ECHEC", at, message: "Réponse de la DGI sans référence de certification." };
    return { statut: "CERTIFIEE", at, ...lu };
  } catch (e) {
    return { statut: "ECHEC", at, message: e instanceof Error ? e.message : "Erreur réseau" };
  }
}

/** Certifie un avoir sur une facture déjà certifiée (identifiants DGI de la facture et de ses articles). */
export async function certifierAvoirFne(config: ConfigFne | null, invoiceId: string, items: { id: string; quantity: number }[], fetcher?: typeof fetch): Promise<EtatFne> {
  const at = new Date().toISOString();
  if (!config?.url || !config.cle) return { statut: "NON_CONFIGUREE", at, message: "Connexion FNE non configurée." };
  if (!invoiceId || !items.length) return { statut: "ECHEC", at, message: "Facture d'origine non certifiée : avoir impossible." };
  try {
    const r = await appeler(config, `/external/invoices/${encodeURIComponent(invoiceId)}/refund`, { items }, fetcher);
    if (!r.ok || !r.json) return { statut: "ECHEC", at, message: messageErreur(r.status, r.texte, r.json) };
    const lu = lireReponse(r.json);
    return { statut: lu.reference ? "CERTIFIEE" : "ECHEC", at, ...lu, message: lu.reference ? null : "Réponse sans référence." };
  } catch (e) {
    return { statut: "ECHEC", at, message: e instanceof Error ? e.message : "Erreur réseau" };
  }
}

/** Contrôle de forme d'une configuration saisie par le cabinet. */
export function verifierConfigFne(c: Partial<ConfigFne>): string[] {
  const erreurs: string[] = [];
  if (!c.url || !/^https?:\/\/[^\s]+$/i.test(c.url.trim())) erreurs.push("Adresse de la plateforme FNE invalide.");
  if (!c.pointDeVente?.trim()) erreurs.push("Point de vente requis (tel qu'enregistré dans votre espace FNE).");
  if (!c.etablissement?.trim()) erreurs.push("Établissement requis (tel qu'enregistré dans votre espace FNE).");
  return erreurs;
}
