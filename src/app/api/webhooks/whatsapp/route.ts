import { after, NextResponse } from 'next/server';
import { trouverClientParTelephone } from '@/lib/whatsapp-processor';
import { emettreWebhook } from '@/lib/webhooks/emettre';
import { deposerPieceWhatsApp, telechargerMediaMeta } from '@/lib/whatsapp-media';
import { isWhatsAppConfigured, sendWhatsAppMessage } from '@/lib/whatsapp';
import { lireEtControlerDocument } from '@/lib/ocr/lecture-auto';

async function repondre(telephone: string, texte: string) {
  if (!isWhatsAppConfigured()) return;
  try { await sendWhatsAppMessage(telephone, texte); } catch (e) { console.warn('[WhatsApp] Réponse impossible :', e instanceof Error ? e.message : e); }
}
import { processIncomingWhatsAppMessage } from '@/lib/whatsapp-processor';
import { verifierSignatureMeta } from '@/lib/webhook-signature';
import { tracerWebhook } from '@/lib/webhook-trace';

/**
 * Webhook WhatsApp — reçoit les messages réels via l'API Meta Cloud (configuré
 * dans Meta Business Suite). Traite le texte/image et confirme par une réponse
 * réelle au client si WHATSAPP_ACCESS_TOKEN/WHATSAPP_PHONE_NUMBER_ID sont
 * configurés (sinon le traitement continue sans réponse, sans rien simuler).
 */
export async function GET(req: Request) {
  // Vérification du webhook (handshake Meta)
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;

  if (VERIFY_TOKEN && mode === "subscribe" && token === VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

type MetaMessage = {
  from?: string;
  type?: string;
  text?: { body?: string };
  image?: { id?: string; mime_type?: string; caption?: string };
  document?: { id?: string; mime_type?: string; filename?: string; caption?: string };
};

type MetaWebhookBody = {
  entry?: Array<{ changes?: Array<{ value?: { messages?: MetaMessage[] } }> }>;
};

export async function POST(req: Request) {
  try {
    // Corps brut indispensable : la signature Meta porte sur les octets reçus,
    // pas sur un JSON re-sérialisé.
    const rawBody = await req.text();

    const verification = verifierSignatureMeta(rawBody, req.headers);
    if (!verification.ok) {
      console.warn(`[WhatsApp Webhook] Requête rejetée : ${verification.reason}`);
      await tracerWebhook({
        fournisseur: "WhatsApp (Meta)",
        resultat: "REFUSE",
        detail: `Notification refusée : ${verification.reason}`,
      });
      return NextResponse.json({ error: verification.reason }, { status: verification.status });
    }

    // Signature valide : la notification vient bien de Meta.
    await tracerWebhook({
      fournisseur: "WhatsApp (Meta)",
      resultat: "ACCEPTE",
      detail: `Notification authentifiée reçue (${rawBody.length} octets)`,
    });

    let body: MetaWebhookBody;
    try {
      body = JSON.parse(rawBody) as MetaWebhookBody;
    } catch {
      return NextResponse.json({ error: 'corps_invalide' }, { status: 400 });
    }

    // Extraction du message WhatsApp (format Meta API)
    const entry = body?.entry?.[0];
    const changes = entry?.changes?.[0];
    const messages = changes?.value?.messages;

    if (!messages || messages.length === 0) {
      return NextResponse.json({ status: "no_messages" });
    }

    const message = messages[0];
    const senderPhone = message.from; // numéro du client
    const messageType = message.type; // text, image, audio

    if (!senderPhone) {
      return NextResponse.json({ status: "no_messages" });
    }

    // Photo ou document : la pièce rejoint le dossier du client (comme un dépôt sur le portail), puis est lue.
    const media = message.type === "image" ? message.image : message.type === "document" ? message.document : undefined;
    if (media?.id) {
      const client = await trouverClientParTelephone(senderPhone);
      if (!client?.cabinetId) return NextResponse.json({ status: "unknown_client" });
      const fichier = await telechargerMediaMeta(media.id);
      if ("erreur" in fichier) {
        console.warn(`[WhatsApp] Pièce non récupérée : ${fichier.erreur}`);
        await repondre(senderPhone, "📎 Nous n'avons pas pu récupérer votre pièce. Renvoyez-la en photo (JPG, PNG) ou en PDF de moins de 10 Mo, ou déposez-la sur votre portail.");
        return NextResponse.json({ status: "piece_non_recuperee" });
      }
      const nom = (message.document?.filename || `whatsapp.${fichier.mimeType === "application/pdf" ? "pdf" : fichier.mimeType.split("/")[1]}`).slice(0, 200);
      const depot = await deposerPieceWhatsApp({ cabinetId: client.cabinetId, clientId: client.id, contenu: fichier.contenu, mimeType: fichier.mimeType, nom, legende: media.caption ?? null, telephone: senderPhone });
      if (!depot) return NextResponse.json({ status: "cabinet_sans_utilisateur" });
      if (depot.lecture) {
        const cabinetId = client.cabinetId;
        after(async () => {
          try { await lireEtControlerDocument({ documentId: depot.documentId, cabinetId, fichier: fichier.contenu, mimeType: fichier.mimeType, nom, sens: depot.sens, auteur: "pièce reçue par WhatsApp" }); }
          catch (e) { console.error("Lecture automatique (WhatsApp) impossible:", e); }
        });
      }
      const cabWebhook = client.cabinetId;
      after(() => emettreWebhook(cabWebhook, "document.received", { id: depot.documentId, clientId: client.id, source: "WHATSAPP", type: fichier.mimeType }));
      await repondre(senderPhone, "📎 Pièce bien reçue et ajoutée à votre dossier. Votre cabinet la vérifie avant toute écriture.");
      return NextResponse.json({ status: "piece_deposee", documentId: depot.documentId });
    }

    const result = await processIncomingWhatsAppMessage({
      senderPhone,
      messageType: messageType === "image" ? "image" : "text",
      textBody: message.text?.body,
    });

    if (result.status !== "processed") {
      // unknown_client : numéro inconnu du portefeuille.
      // image_non_traitee / montant_absent : aucune écriture n'est créée, le
      // client a été invité à préciser son message.
      console.log(`[WhatsApp] Message non comptabilisé (${result.status}) — ${senderPhone}.`);
      return NextResponse.json(result);
    }

    console.log(`[WhatsApp] ✅ Écriture créée pour ${result.clientName} (${senderPhone}) - "${result.libelle}"`);

    return NextResponse.json(result);

  } catch (error) {
    console.error("[WhatsApp Webhook] Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
