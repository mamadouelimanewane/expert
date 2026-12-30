import { createHmac } from "crypto";
import { prismaSystem } from "@/lib/prisma";

// Émission des webhooks sortants enregistrés par le cabinet (Paramètres › Clés API). Chaque envoi est signé :
// en-tête X-C360-Signature = "sha256=" + HMAC-SHA256(secret, horodatage + "." + corps), X-C360-Timestamp = horodatage.
// Le destinataire recalcule la signature et refuse un horodatage trop ancien. Aucune donnée sensible n'est mise dans le corps
// au-delà des identifiants et montants de l'objet concerné.

export const EVENEMENTS_WEBHOOK = ["invoice.created", "invoice.paid", "mission.completed", "document.received"] as const;
export type EvenementWebhook = (typeof EVENEMENTS_WEBHOOK)[number];

export function signerWebhook(secret: string, horodatage: string, corps: string) {
  return "sha256=" + createHmac("sha256", secret).update(`${horodatage}.${corps}`).digest("hex");
}

/** Envoie l'événement à chaque webhook actif du cabinet ; ne lève jamais (un échec ne bloque pas l'action métier). */
export async function emettreWebhook(cabinetId: string, evenement: EvenementWebhook, donnees: Record<string, unknown>) {
  try {
    const cibles = await prismaSystem.webhook.findMany({ where: { cabinetId, event: evenement, isActive: true }, select: { id: true, url: true, secret: true } });
    if (!cibles.length) return { envoyes: 0 };
    const horodatage = String(Math.floor(Date.now() / 1000));
    const corps = JSON.stringify({ evenement, emisLe: new Date().toISOString(), donnees });
    const resultats = await Promise.allSettled(cibles.map(async (c) => {
      const r = await fetch(c.url, {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(5000),
        headers: { "Content-Type": "application/json", "User-Agent": "Cabinet360-Webhooks/1", "X-C360-Event": evenement, "X-C360-Timestamp": horodatage, "X-C360-Signature": signerWebhook(c.secret, horodatage, corps) },
        body: corps,
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
    }));
    const echecs = resultats.filter((r) => r.status === "rejected").length;
    if (echecs) console.warn(`[webhooks] ${echecs}/${cibles.length} envoi(s) ${evenement} en échec`);
    return { envoyes: cibles.length - echecs, echecs };
  } catch (e) {
    console.warn("[webhooks] émission impossible :", e instanceof Error ? e.message : e);
    return { envoyes: 0 };
  }
}
