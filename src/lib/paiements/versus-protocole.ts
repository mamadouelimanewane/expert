// ─────────────────────────────────────────────────────────────────────────────
// Agrégateur de paiement Versus Fintech — règles pures (sans réseau ni base).
//
// Versus regroupe plusieurs moyens de paiement (mobile money, cartes…) derrière
// une seule API : le cabinet demande un paiement pour une facture, Versus
// renvoie un lien et des instructions, puis notifie le résultat par webhook.
//
// Les notifications Versus ne sont pas signées. Une notification n'est donc
// JAMAIS crue sur parole : le statut est redemandé à Versus, et la facture
// n'est soldée que si la confirmation porte la bonne référence, le statut
// COMPLETED, la devise XOF et un montant au moins égal au total TTC.
// ─────────────────────────────────────────────────────────────────────────────

export type StatutVersus = "COMPLETED" | "FAILED" | "REJECTED" | "CANCELLED" | "PENDING" | "INCONNU";

const PREFIXE = "c360";

/**
 * Référence partenaire unique par tentative de paiement : elle porte
 * l'identifiant de la facture (pour retrouver la facture à la notification)
 * et un horodatage (une facture peut faire l'objet de plusieurs tentatives).
 */
export function referenceExterne(invoiceId: string, maintenant: number = Date.now()): string {
  return `${PREFIXE}-${invoiceId}-${maintenant.toString(36)}`;
}

export function invoiceIdDepuisReference(reference: unknown): string | null {
  if (typeof reference !== "string") return null;
  const m = reference.match(/^c360-([a-f0-9]{24})-[a-z0-9]+$/i);
  return m ? m[1].toLowerCase() : null;
}

export type FacturePourPaiement = {
  id: string;
  invoiceNumber: string;
  total: number;
  client: { companyName?: string | null; firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null };
};

/** Corps de la demande de paiement (POST /api/payment), sans service = page de choix Versus. */
export function construireDemandePaiement(
  facture: FacturePourPaiement,
  options: { nomMarchand: string; reference: string; serviceId?: number; numeroCompte?: string; urlSucces?: string | null; urlEchec?: string | null },
) {
  const c = facture.client;
  const prenom = (c.firstName || "").trim();
  const nom = (c.lastName || "").trim();
  const raison = (c.companyName || "").trim();
  return {
    name: `Facture ${facture.invoiceNumber}`,
    merchant_name: options.nomMarchand.slice(0, 100),
    first_name: prenom || raison || "Client",
    middle_name: null,
    last_name: nom || (prenom ? "" : raison) || "Client",
    external_reference: options.reference,
    order_reference: facture.invoiceNumber,
    phone_number: c.phone || null,
    email: c.email || null,
    success_url: options.urlSucces ?? null,
    failure_url: options.urlEchec ?? null,
    amount: Math.round(facture.total),
    currency: "XOF",
    metadata: { source: "cabinet-360", invoiceId: facture.id, invoiceNumber: facture.invoiceNumber },
    ...(options.serviceId !== undefined ? { service_id: options.serviceId, payment_account_number: options.numeroCompte ?? "" } : {}),
  };
}

/** Lit un champ dans la réponse, qu'elle soit enveloppée dans `data` ou non. */
export function champ(reponse: unknown, ...noms: string[]): unknown {
  const objets = [reponse, (reponse as { data?: unknown } | null)?.data];
  for (const o of objets) {
    if (o && typeof o === "object" && !Array.isArray(o)) {
      for (const n of noms) {
        const v = (o as Record<string, unknown>)[n];
        if (v !== undefined && v !== null && v !== "") return v;
      }
    }
  }
  return undefined;
}

export function statutVersus(valeur: unknown): StatutVersus {
  const s = String(valeur ?? "").trim().toUpperCase();
  if (s === "COMPLETED" || s === "SUCCESS" || s === "SUCCESSFUL" || s === "PAID") return "COMPLETED";
  if (s === "FAILED") return "FAILED";
  if (s === "REJECTED") return "REJECTED";
  if (s === "CANCELLED" || s === "CANCELED") return "CANCELLED";
  if (s === "PENDING" || s === "PROCESSING" || s === "INITIATED" || s === "CREATED") return "PENDING";
  return "INCONNU";
}

const montant = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[\s ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/**
 * Décide si la confirmation obtenue de Versus solde la facture. Toutes les
 * conditions doivent être réunies ; sinon la raison est rendue pour le journal.
 */
export function confirmationSoldeFacture(
  confirmation: unknown,
  attendu: { referenceExterne: string; invoiceId: string; totalTTC: number },
): { ok: true; montant: number } | { ok: false; raison: string } {
  const statut = statutVersus(champ(confirmation, "status", "transaction_status", "state"));
  if (statut !== "COMPLETED") return { ok: false, raison: `statut ${statut}` };
  const ref = champ(confirmation, "external_reference", "externalReference");
  if (typeof ref === "string" && ref !== attendu.referenceExterne) return { ok: false, raison: "référence partenaire différente" };
  if (typeof ref === "string" && invoiceIdDepuisReference(ref) !== attendu.invoiceId) return { ok: false, raison: "facture différente" };
  const devise = String(champ(confirmation, "currency") ?? "XOF").toUpperCase();
  if (devise !== "XOF") return { ok: false, raison: `devise ${devise}` };
  const m = montant(champ(confirmation, "amount", "paid_amount"));
  if (m === null) return { ok: false, raison: "montant absent" };
  if (m + 1 < Math.round(attendu.totalTTC)) return { ok: false, raison: `montant ${m} inférieur au total ${Math.round(attendu.totalTTC)}` };
  return { ok: true, montant: m };
}
